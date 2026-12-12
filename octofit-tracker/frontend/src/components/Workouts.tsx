import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

const userEmail = 'mona@example.com';

type WorkoutSuggestion = {
  title: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason: string;
};

type WorkoutState =
  | { status: 'loading' }
  | { status: 'loaded'; suggestions: WorkoutSuggestion[] }
  | { status: 'error'; message: string };

export default function Workouts() {
  const [state, setState] = useState<WorkoutState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    getJson<{ suggestions: WorkoutSuggestion[] }>(
      `/api/workouts/suggestions/${encodeURIComponent(userEmail)}`,
    )
      .then(({ suggestions }) => {
        if (active) setState({ status: 'loaded', suggestions });
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Request failed';
        setState({ status: 'error', message });
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {state.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
        {state.status === 'error' && <p role="alert">Unable to load workout suggestions: {state.message}</p>}
        {state.status === 'loaded' && state.suggestions.length === 0 && <p>No workout suggestions yet.</p>}
        {state.status === 'loaded' && state.suggestions.length > 0 && (
          <ul className="list-group">
            {state.suggestions.map((suggestion, index) => (
              <li className="list-group-item" key={`${suggestion.title}-${index}`}>
                <h3 className="h6">{suggestion.title}</h3>
                {suggestion.focus && <p>Focus: {suggestion.focus}</p>}
                {suggestion.minutes !== undefined && <p>Duration: {suggestion.minutes} minutes</p>}
                {suggestion.difficulty && <p>Difficulty: {suggestion.difficulty}</p>}
                <p>{suggestion.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
