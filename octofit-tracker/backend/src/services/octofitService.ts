import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || !mongoose.Types.ObjectId.isValid(userId)
    || typeof teamId !== 'string'
    || !mongoose.Types.ObjectId.isValid(teamId)
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.exists({ _id: userId }),
    Team.exists({ _id: teamId }),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('User or team not found'), { status: 404 });
  }

  return Activity.create({
    user: new mongoose.Types.ObjectId(userId),
    team: new mongoose.Types.ObjectId(teamId),
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  const { name, mascot, members = [] } = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (
    typeof name !== 'string'
    || name.trim().length === 0
    || typeof mascot !== 'string'
    || mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  if (!Array.isArray(members)) {
    throw Object.assign(new Error('Invalid team members'), { status: 400 });
  }

  const memberIds = members as unknown[];
  if (memberIds.some((memberId) =>
    typeof memberId !== 'string' || !mongoose.Types.ObjectId.isValid(memberId)
  )) {
    throw Object.assign(new Error('Invalid team member'), { status: 400 });
  }

  const uniqueMemberIds = [...new Set(memberIds as string[])];
  const foundMembers = await User.find({
    _id: { $in: uniqueMemberIds },
  }).select('_id').lean();
  if (foundMembers.length !== uniqueMemberIds.length) {
    throw Object.assign(new Error('Team member not found'), { status: 404 });
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: uniqueMemberIds,
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
  ]);

  const teamIds = totals.map(({ _id }) => _id).filter(Boolean);
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamNames = new Map(
    teams.map((team) => [team._id.toString(), team.name]),
  );

  return totals
    .map(({ _id, totalPoints }) => ({
      teamName: teamNames.get(_id.toString()),
      totalPoints,
    }))
    .filter((entry): entry is { teamName: string; totalPoints: number } =>
      typeof entry.teamName === 'string'
    )
    .sort((left, right) =>
      right.totalPoints - left.totalPoints
      || left.teamName.localeCompare(right.teamName)
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const workouts = await Workout.find().sort({ title: 1 }).lean();
  const goalMatch = workouts.find((workout) =>
    workout.focus.toLowerCase() === user.fitnessGoal.toLowerCase()
  );
  if (goalMatch) {
    return [{
      ...goalMatch,
      reason: `This workout supports your ${user.fitnessGoal} fitness goal.`,
    }];
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();
  if (!recentActivity) return [];

  const focus = recentActivity.type.toLowerCase();
  const activityMatch = workouts.find((workout) =>
    workout.focus.toLowerCase() === focus
  );
  if (!activityMatch) return [];

  return [{
    ...activityMatch,
    reason: `This workout builds on your recent ${recentActivity.type} activity.`,
  }];
}

export { User };
