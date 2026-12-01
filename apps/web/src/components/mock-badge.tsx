/** Identifica dados fictícios ou ações simuladas, como exige o kickoff da E1. */
export function MockBadge({ label = 'Mock' }: { label?: string }) {
  return <span className="badge badge-mock">{label}</span>;
}
