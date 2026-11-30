import { HardHat } from 'lucide-react';

export default function WorkerAvatar({ photoUrl, name, isPresent, size = 38 }) {
  const iconSize = Math.round(size * 0.5);

  return (
    <div className="avatar-wrap" style={{ width: size, height: size }}>
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={name || 'Ouvrier'}
          className="avatar-img"
          style={{ width: size, height: size }}
        />
      ) : (
        <div
          className={`avatar ${isPresent ? 'avatar-present' : 'avatar-absent'}`}
          style={{ width: size, height: size }}
        >
          <HardHat size={iconSize} />
        </div>
      )}
      <span
        className="avatar-dot"
        style={{ background: isPresent ? 'var(--success)' : 'var(--danger)' }}
        title={isPresent ? 'Connecté' : 'Hors ligne'}
      />
    </div>
  );
}
