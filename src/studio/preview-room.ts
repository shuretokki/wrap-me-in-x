interface VerticalSpan {
  top: number;
  bottom: number;
}

/**
 * Find a scroll distance that shows a piece above a card.
 *
 * @param piece - Top and bottom of a piece in viewport pixels.
 * @param room - Top and bottom of visible space in viewport pixels.
 * @returns Signed scroll distance in pixels. Zero keeps scroll position.
 */
export function scrollForPiece(
  piece: VerticalSpan,
  room: VerticalSpan,
) {
  const size = piece.bottom - piece.top;
  if (room.bottom <= room.top) {
    return 0;
  }
  if (piece.top < room.top || size > room.bottom - room.top) {
    return piece.top - room.top;
  }
  return Math.max(0, piece.bottom - room.bottom);
}
