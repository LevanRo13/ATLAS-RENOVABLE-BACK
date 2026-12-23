import type { LayerVisualSignature } from '../utils/layerStyles';

interface LayerSwatchProps {
  signature: LayerVisualSignature;
  geometryType?: string | null;
  size?: 'sm' | 'md';
}

export function LayerSwatch({ signature, geometryType, size = 'md' }: LayerSwatchProps) {
  const dim = size === 'sm' ? 16 : 22;
  const geom = (geometryType ?? '').toLowerCase();
  const isPoint = geom.includes('point');
  const isLine = geom.includes('line');
  const patternId = `sw-${signature.primaryColor.replace('#', '')}-${signature.pattern}-${dim}`;

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 24 24"
      className="shrink-0 rounded-md ring-1 ring-white/15"
      aria-hidden="true"
    >
      <defs>
        {signature.pattern === 'hatch' && (
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill={signature.primaryColor} fillOpacity="0.28" />
            <line x1="0" y1="0" x2="0" y2="6" stroke={signature.primaryColor} strokeWidth="2" />
          </pattern>
        )}
        {signature.pattern === 'cross' && (
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill={signature.primaryColor} fillOpacity="0.24" />
            <path d="M0 0L6 6M6 0L0 6" stroke={signature.primaryColor} strokeWidth="1.2" />
          </pattern>
        )}
        {signature.pattern === 'dots' && (
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill={signature.primaryColor} fillOpacity="0.22" />
            <circle cx="3" cy="3" r="1.4" fill={signature.primaryColor} />
          </pattern>
        )}
      </defs>

      <rect width="24" height="24" fill="#0b131e" />

      {isPoint ? (
        signature.marker === 'diamond' ? (
          <polygon
            points="12,4 20,12 12,20 4,12"
            fill={signature.primaryColor}
            stroke="#f8fafc"
            strokeWidth="1.6"
          />
        ) : signature.marker === 'square' ? (
          <rect
            x="6"
            y="6"
            width="12"
            height="12"
            rx="2"
            fill={signature.primaryColor}
            stroke="#f8fafc"
            strokeWidth="1.6"
          />
        ) : signature.marker === 'triangle' ? (
          <polygon
            points="12,4 20,19 4,19"
            fill={signature.primaryColor}
            stroke="#f8fafc"
            strokeWidth="1.5"
          />
        ) : (
          <circle
            cx="12"
            cy="12"
            r="6.5"
            fill={signature.primaryColor}
            stroke="#f8fafc"
            strokeWidth="1.6"
          />
        )
      ) : isLine ? (
        <line
          x1="3"
          y1="17"
          x2="21"
          y2="7"
          stroke={signature.primaryColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={signature.dash ? signature.dash.join(' ') : undefined}
        />
      ) : (
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="3"
          fill={signature.pattern === 'solid' ? signature.primaryColor : `url(#${patternId})`}
          fillOpacity={signature.pattern === 'solid' ? 0.6 : 1}
          stroke={signature.strokeColor}
          strokeWidth="1.8"
          strokeDasharray={signature.dash ? signature.dash.slice(0, 2).join(' ') : undefined}
        />
      )}
    </svg>
  );
}
