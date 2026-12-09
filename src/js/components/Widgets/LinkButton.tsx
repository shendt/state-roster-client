import { Button } from '@mui/material';
import { type ReactNode } from 'react';
import { renderLog } from '../../common/utils/logging';

/** An action that reads as a link, like the wireframe's "Edit" and "Skip all". */
export default function LinkButton ({ onClick, children, sx }: { onClick: () => void; children: ReactNode; sx?: object }) {
  renderLog('LinkButton');
  return (
    <Button variant="text" size="small" onClick={onClick} sx={{ minWidth: 0, p: 0, fontWeight: 400, fontSize: 'inherit', verticalAlign: 'baseline', '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' }, ...sx }}>
      {children}
    </Button>
  );
}
