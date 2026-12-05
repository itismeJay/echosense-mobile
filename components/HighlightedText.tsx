import React from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { highlightSegments } from '../lib/alertSummary';
import { FONTS } from '../lib/theme';
import { useTheme } from '../lib/useTheme';

interface Props {
  text: string;
  terms: string[];
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  selectable?: boolean;
}

/** Text with monitored words shown bold on a tinted background. */
export default function HighlightedText({
  text,
  terms,
  style,
  numberOfLines,
  selectable,
}: Props) {
  const palette = useTheme();
  const mark: TextStyle = {
    fontFamily: FONTS.semibold,
    color: palette.text,
    backgroundColor: palette.mediumBackground,
  };
  return (
    <Text style={style} numberOfLines={numberOfLines} selectable={selectable}>
      {highlightSegments(text, terms).map((segment, index) =>
        segment.match ? (
          <Text key={index} style={mark}>
            {segment.text}
          </Text>
        ) : (
          segment.text
        )
      )}
    </Text>
  );
}
