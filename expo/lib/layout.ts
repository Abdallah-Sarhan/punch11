import { useWindowDimensions, type TextStyle, type ViewStyle } from "react-native";

import { space } from "./theme";

/** The widest a column of text and controls reads well, in points. */
export const READABLE_WIDTH = 640;

/**
 * Keeps a screen's content in one readable, centred column on tablets, foldables and landscape phones. Spread it
 * into a scroll view's `contentContainerStyle` (or a screen's content view); grounds, scenes and full-bleed art stay
 * outside it and run edge to edge.
 */
export const readable: ViewStyle = { width: "100%", maxWidth: READABLE_WIDTH, alignSelf: "center" };

/**
 * Times and spans read left to right even in Arabic, so "07:00 – 14:00" never flips to "14:00 – 07:00".
 * Spread into a text style beside the tabular figures.
 */
export const numeric: TextStyle = { direction: "ltr", writingDirection: "ltr" };

/**
 * How many columns of at least `minWidth` fit the window, for grids that should grow on wide screens
 * (`numColumns={columns}`, `key={columns}` on a FlatList). `width` is each column's width inside the page margins.
 */
export function useColumns(minWidth: number, gap: number = space.item, margin: number = space.margin) {
  const { width } = useWindowDimensions();
  const inner = width - margin * 2;
  const columns = Math.max(1, Math.floor((inner + gap) / (minWidth + gap)));
  return { columns, width: (inner - gap * (columns - 1)) / columns };
}
