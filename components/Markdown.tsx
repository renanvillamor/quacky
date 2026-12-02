import { View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { fonts } from '@/lib/theme/tokens';
import { Text } from './Text';

/**
 * A small markdown renderer for GitHub release notes: headings, bullet and numbered
 * lists, paragraphs, **bold**, `code`, and [links](url) (shown as their text, since
 * Quacky never opens a browser). Anything else is shown as plain text.
 */
export function Markdown({ source }: { source: string }) {
  const { space } = useTheme();
  const blocks = toBlocks(source);
  return (
    <View style={{ gap: space.sm }}>
      {blocks.map((b, i) => {
        if (b.kind === 'heading') {
          return (
            <Text key={i} variant={b.level <= 2 ? 'bodyStrong' : 'label'} accessibilityRole="header" style={{ marginTop: i ? space.sm : 0 }}>
              <Inline text={b.text} />
            </Text>
          );
        }
        if (b.kind === 'item') {
          return (
            <View key={i} style={{ flexDirection: 'row', gap: space.sm, paddingLeft: space.xs }}>
              <Text tone="silt">{b.marker}</Text>
              <Text style={{ flex: 1 }}>
                <Inline text={b.text} />
              </Text>
            </View>
          );
        }
        return (
          <Text key={i}>
            <Inline text={b.text} />
          </Text>
        );
      })}
    </View>
  );
}

type Block =
  | { kind: 'heading'; level: number; text: string }
  | { kind: 'item'; marker: string; text: string }
  | { kind: 'para'; text: string };

function toBlocks(src: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: 'para', text: para.join(' ') });
    para = [];
  };
  for (const raw of src.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^[-*+]\s+(.*)$/);
    const numbered = line.match(/^(\d+)[.)]\s+(.*)$/);
    if (!line) flush();
    else if (heading) {
      flush();
      out.push({ kind: 'heading', level: heading[1]!.length, text: heading[2]! });
    } else if (bullet) {
      flush();
      out.push({ kind: 'item', marker: '•', text: bullet[1]! });
    } else if (numbered) {
      flush();
      out.push({ kind: 'item', marker: `${numbered[1]}.`, text: numbered[2]! });
    } else para.push(line);
  }
  flush();
  return out;
}

function Inline({ text }: { text: string }) {
  // Links become their text; then split on **bold** and `code`.
  const plain = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const parts = plain.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? (
          <Text key={i} style={{ fontFamily: fonts.semibold }}>
            {p.slice(2, -2)}
          </Text>
        ) : p.startsWith('`') ? (
          <Text key={i} tone="silt">
            {p.slice(1, -1)}
          </Text>
        ) : (
          p
        ),
      )}
    </>
  );
}
