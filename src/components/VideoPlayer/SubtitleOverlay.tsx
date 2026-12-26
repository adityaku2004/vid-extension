import React from 'react';
import { SubtitleCue, SubtitleSettings } from '../../types';

interface SubtitleOverlayProps {
  cue: SubtitleCue | null;
  settings: SubtitleSettings;
  controlsVisible?: boolean;
}

function buildOutlineShadow(outline: SubtitleSettings['outline'], outlineColor = 'rgba(0,0,0,0.95)'): string {
  switch (outline) {
    case 'none':
      return 'none';
    case 'strong':
      return `-2px -2px 0 ${outlineColor}, 2px -2px 0 ${outlineColor}, -2px 2px 0 ${outlineColor}, 2px 2px 0 ${outlineColor}, 0 3px 8px rgba(0,0,0,0.95)`;
    case 'thin':
    default:
      return `0 2px 4px ${outlineColor}, 0 0 2px ${outlineColor}, 0 0 10px rgba(0,0,0,0.6)`;
  }
}

export const SubtitleOverlay: React.FC<SubtitleOverlayProps> = ({
  cue,
  settings,
  controlsVisible = false
}) => {
  if (!cue || !settings.enabled || !cue.text) return null;

  const preserveAss = settings.preserveAssStyles !== false;
  const assStyle = preserveAss ? cue.style : undefined;

  const getSizeClasses = () => {
    switch (settings.size) {
      case 'small':
        return 'text-sm sm:text-base md:text-lg';
      case 'large':
        return 'text-xl sm:text-2xl md:text-3xl font-semibold';
      case 'extralarge':
        return 'text-2xl sm:text-3xl md:text-4xl font-bold';
      case 'medium':
      default:
        return 'text-base sm:text-xl md:text-2xl font-medium';
    }
  };

  const getPositionClasses = () => {
    const align = assStyle?.align;
    if (align?.startsWith('top-')) return 'top-12 md:top-16';
    if (align?.startsWith('middle-')) return 'top-1/2 -translate-y-1/2';

    switch (settings.position) {
      case 'top':
        return 'top-12 md:top-16';
      case 'middle':
        return 'top-1/2 -translate-y-1/2';
      case 'bottom':
      default:
        return controlsVisible ? 'bottom-24 md:bottom-28' : 'bottom-8 md:bottom-12';
    }
  };

  const getJustifyClass = () => {
    const align = assStyle?.align;
    if (align?.endsWith('-left')) return 'justify-start';
    if (align?.endsWith('-right')) return 'justify-end';
    return 'justify-center';
  };

  const hasCustomPos = Boolean(assStyle?.positionPercent);
  const containerStyle: React.CSSProperties = hasCustomPos
    ? {
        position: 'absolute',
        left: `${assStyle!.positionPercent!.x}%`,
        top: `${assStyle!.positionPercent!.y}%`,
        transform: 'translate(-50%, -50%)'
      }
    : {};

  const fontFamily =
    settings.font === 'mono'
      ? 'JetBrains Mono, monospace'
      : settings.font === 'serif'
        ? 'Georgia, serif'
        : assStyle?.fontName
          ? `"${assStyle.fontName.replace(/"/g, '')}", Plus Jakarta Sans, sans-serif`
          : 'Plus Jakarta Sans, sans-serif';

  const textStyle: React.CSSProperties = {
    color: assStyle?.color || settings.color,
    backgroundColor: `rgba(0, 0, 0, ${settings.backgroundOpacity})`,
    textShadow: buildOutlineShadow(settings.outline, assStyle?.outlineColor),
    fontFamily,
    fontWeight: assStyle?.bold ? 700 : undefined,
    fontStyle: assStyle?.italic ? 'italic' : undefined,
    textDecoration: assStyle?.underline ? 'underline' : undefined
  };

  return (
    <div
      style={containerStyle}
      className={
        hasCustomPos
          ? 'z-30 pointer-events-none px-2'
          : `absolute left-0 right-0 z-30 pointer-events-none flex ${getJustifyClass()} px-6 transition-all duration-200 ${getPositionClasses()}`
      }
    >
      <div
        className={`max-w-4xl text-center px-4 py-1.5 rounded-md leading-relaxed tracking-wide transition-all duration-100 ${getSizeClasses()}`}
        style={textStyle}
      >
        <span className="whitespace-pre-line select-none">{cue.text}</span>
      </div>
    </div>
  );
};
