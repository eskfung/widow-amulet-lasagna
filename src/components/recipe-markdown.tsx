import { marked, type Token, type Tokens } from 'marked';
import { Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { isWebUrl } from '@/utils/recipe-links';

// Some Docs style every ingredient as a small heading, so only larger ones look like headings.
const MAX_PROMINENT_HEADING_DEPTH = 3;

interface RecipeMarkdownProps {
  markdown: string;
}

export function RecipeMarkdown({ markdown }: RecipeMarkdownProps) {
  return (
    <View style={styles.blocks}>
      <Blocks tokens={marked.lexer(markdown)} />
    </View>
  );
}

function Blocks({ tokens }: { tokens: Token[] }) {
  return tokens.map((token, index) => <Block key={index} token={token} />);
}

function Block({ token }: { token: Token }) {
  switch (token.type) {
    case 'space':
    case 'def':
      return null;
    case 'heading':
      return token.depth <= MAX_PROMINENT_HEADING_DEPTH ? (
        <ThemedText role="heading" style={styles.heading}>
          <Inline tokens={token.tokens} />
        </ThemedText>
      ) : (
        <ThemedText style={[styles.bold, styles.minorHeading]}>
          <Inline tokens={token.tokens} />
        </ThemedText>
      );
    case 'list':
      return <List list={token as Tokens.List} />;
    case 'table':
      return <Table table={token as Tokens.Table} />;
    case 'blockquote':
      return (
        <View style={styles.quote}>
          <Blocks tokens={token.tokens ?? []} />
        </View>
      );
    case 'hr':
      return <ThemedText themeColor="textSecondary">———</ThemedText>;
    default:
      return (
        <ThemedText>
          <Inline tokens={[token]} />
        </ThemedText>
      );
  }
}

function List({ list }: { list: Tokens.List }) {
  return (
    <View style={styles.list}>
      {list.items.map((item, index) => (
        <View key={index} style={styles.listItem}>
          <ThemedText>{list.ordered ? `${Number(list.start) + index}.` : '•'}</ThemedText>
          <View style={styles.listItemContent}>
            <Blocks tokens={item.tokens} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Table({ table }: { table: Tokens.Table }) {
  return (
    <View style={styles.list}>
      {[table.header, ...table.rows].map((row, rowIndex) => (
        <View key={rowIndex} style={styles.tableRow}>
          {row.map((cell, cellIndex) => (
            <ThemedText key={cellIndex} style={[styles.tableCell, cell.header && styles.bold]}>
              <Inline tokens={cell.tokens} />
            </ThemedText>
          ))}
        </View>
      ))}
    </View>
  );
}

function Inline({ tokens = [] }: { tokens?: Token[] }) {
  return tokens.map((token, index) => <InlineToken key={index} token={token} />);
}

function InlineToken({ token }: { token: Token }) {
  switch (token.type) {
    case 'br':
      return '\n';
    case 'strong':
      return (
        <ThemedText style={styles.bold}>
          <Inline tokens={token.tokens} />
        </ThemedText>
      );
    case 'em':
      return (
        <ThemedText style={styles.italic}>
          <Inline tokens={token.tokens} />
        </ThemedText>
      );
    case 'link':
      if (!isWebUrl(token.href)) return <Inline tokens={token.tokens} />;
      return (
        <ThemedText role="link" style={styles.link} onPress={() => Linking.openURL(token.href)}>
          <Inline tokens={token.tokens} />
        </ThemedText>
      );
    default:
      if ('tokens' in token && token.tokens) return <Inline tokens={token.tokens} />;
      // A single newline is only a line wrap in Markdown, but would break the line here.
      return ('text' in token ? token.text : token.raw).replace(/\n/g, ' ');
  }
}

const styles = StyleSheet.create({
  blocks: {
    gap: Spacing.three,
  },
  bold: {
    fontWeight: 700,
  },
  heading: {
    fontSize: 20,
    fontWeight: 700,
    lineHeight: 28,
    marginTop: Spacing.two,
  },
  italic: {
    fontStyle: 'italic',
  },
  link: {
    textDecorationLine: 'underline',
  },
  list: {
    gap: Spacing.two,
  },
  listItem: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  listItemContent: {
    flex: 1,
    gap: Spacing.two,
  },
  // Pulls runs of small headings together, so they read as a list.
  minorHeading: {
    marginVertical: -Spacing.one,
  },
  quote: {
    gap: Spacing.two,
    paddingLeft: Spacing.three,
  },
  tableCell: {
    flex: 1,
  },
  tableRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
