// dialogStyles.ts
import { Box, DialogActions, DialogTitle, IconButton, Typography } from '@mui/material';
import styled from 'styled-components';
import { divider, navy } from './consoleTheme';

/** The X at the right end of a dialog title. */
export const CloseButton = styled(IconButton)`
  margin-left: auto;
`;

/** A heading for a part of a dialog, such as its sample data or recent runs. */
export const SectionHeading = styled(Typography)`
  font-weight: 500;
  margin-top: 24px;
  margin-bottom: 8px;
`;

/** A bordered list that scrolls once it is taller than $maxHeight pixels. */
export const ScrollBox = styled(Box)<{ $maxHeight: number }>`
  border: 1px solid ${divider};
  max-height: ${({ $maxHeight }) => $maxHeight}px;
  overflow-y: auto;
`;

/** A dialog's title. Its children sit in a row, so a CloseButton after the text goes to the right end. */
export const ModalTitle = styled(DialogTitle)`
  display: flex;
  align-items: center;
  gap: 8px;
  color: ${navy};
  font-weight: 500;
  font-size: 1.4rem;
`;

/** A dialog's buttons. */
export const ModalFooter = styled(DialogActions)`
  padding: 8px 24px 20px;
`;
