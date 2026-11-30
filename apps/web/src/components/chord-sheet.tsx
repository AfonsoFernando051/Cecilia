import type { Song } from '@missa/chords';

export function ChordSheet({ song }: { song: Song }) {
  return (
    <div className="chord-sheet">
      {song.sections.map((section, sectionIndex) => (
        <div key={sectionIndex}>
          {section.label && <p>{section.label}</p>}
          {section.lines.map((line, lineIndex) => {
            if (line.kind === 'empty') return <br key={lineIndex} />;
            if (line.kind === 'comment') return <p key={lineIndex}>{line.text}</p>;
            return (
              <div className="chord-line" key={lineIndex}>
                {line.segments.map((segment, segmentIndex) => (
                  <span className="chord-segment" key={segmentIndex}>
                    <span className="chord-symbol">{segment.chord?.text}</span>
                    <span>{segment.lyric}</span>
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
