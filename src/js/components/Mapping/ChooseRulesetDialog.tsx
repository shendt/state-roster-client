import Close from '@mui/icons-material/Close';
import { Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { RulesetSummary } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { listedRulesets } from '../../utils/rulesetUtils';
import { setShowRulesetModal } from '../Navigation/AppModals';
import LinkButton from '../Widgets/LinkButton';
import Pending from '../Widgets/Pending';

interface Props {
  /** The WeVote field the rulesets are for, shown in the title. */
  target?: string;
  rulesetIds?: number[];
  /** Values the Add and Edit Ruleset dialogs test rules on, and the state they came from. */
  sampleValues?: string[];
  sampleStateCode?: string;
  /** Without onSave nothing is picked: the dialog only lists the rulesets, to edit or add one, as the header opens it. */
  onSave?: (rulesetIds: number[]) => void;
  onClose: () => void;
}

/**
 * The wireframe's "Choose Ruleset" modal: picks the saved rulesets a field runs, in the order they are ticked.
 * Archived rulesets can't be added, but one the field already runs stays listed, greyed, so it can be removed.
 */
export default function ChooseRulesetDialog ({ target = '', rulesetIds = [], sampleValues = [], sampleStateCode, onSave, onClose }: Props) {
  renderLog('ChooseRulesetDialog');
  const rulesets = useApi<RulesetSummary[]>('/rulesets?summary=true');
  const [chosen, setChosen] = useState<number[]>(rulesetIds);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const all = rulesets.data ?? [];
  const listed = listedRulesets(all, onSave ? chosen : null, search, showArchived);
  let emptyNote = 'No rulesets yet. Add one below.';
  if (search.trim()) emptyNote = 'No ruleset matches the search.';
  else if (all.length > 0) emptyNote = 'Every ruleset is archived. Tick Show archived results to see them.';
  const toggle = (id: number) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>
        {onSave ? `Choose Ruleset${target ? ` for ${target}` : ''}` : 'Rulesets'}
        <Tooltip title="Close">
          <IconButton onClick={onClose} sx={{ ml: 'auto' }}>
            <Close />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        <TextField
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
          size="small"
          sx={{ mt: 1 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
        />
        <Typography color="text.secondary" sx={{ fontSize: '0.8rem', fontStyle: 'italic', mt: 2, mb: 0.5 }}>
          {onSave ? 'Existing rulesets. Ticked ones run in the order they were ticked.' : 'Existing rulesets.'}
        </Typography>
        {!rulesets.data ? <Pending query={rulesets} /> : (
          <Box sx={{ border: '1px solid', borderColor: 'divider', maxHeight: 320, overflowY: 'auto' }}>
            {listed.length === 0 && <Typography color="text.secondary" sx={{ p: 1.5 }}>{emptyNote}</Typography>}
            {listed.map((r) => {
              const order = chosen.indexOf(r.rulesetId);
              return (
                <Stack
                  key={r.rulesetId}
                  direction="row"
                  sx={{ alignItems: 'center', px: 1.5, py: 0.25, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 }, opacity: r.isActive ? 1 : 0.55 }}
                >
                  {onSave && <Typography sx={{ width: 28, color: 'text.secondary', fontSize: '0.85rem' }}>{order >= 0 ? `${order + 1}.` : ''}</Typography>}
                  <Typography sx={{ flex: 1, fontSize: '1.05rem', py: onSave ? 0 : 0.75 }}>{r.name}</Typography>
                  {!r.isActive && <Chip label={r.missing ? 'deleted' : 'archived'} size="small" sx={{ mr: 1 }} />}
                  {onSave && (
                    <>
                      <Checkbox
                        size="small"
                        checked={order >= 0}
                        // An archived ruleset can be taken off the field, not put back on.
                        disabled={!r.isActive && order < 0}
                        onChange={() => toggle(r.rulesetId)}
                        slotProps={{ input: { 'aria-label': `Select ruleset ${r.name}` } }}
                      />
                      <Typography color="secondary" sx={{ fontSize: '0.75rem', width: 90 }}>Select ruleset</Typography>
                    </>
                  )}
                  {/* A deleted ruleset has nothing to open, so its row keeps the space but has no Edit. */}
                  {r.missing ?
                    <Box sx={{ width: 24 }} /> :
                    <LinkButton sx={{ fontSize: '0.75rem' }} onClick={() => setShowRulesetModal(true, { rulesetId: r.rulesetId, sampleValues, sampleStateCode })}>Edit</LinkButton>}
                </Stack>
              );
            })}
          </Box>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
          <LinkButton onClick={() => setShowRulesetModal(true, { sampleValues, sampleStateCode })}>+ Add rule</LinkButton>
          <FormControlLabel
            label="Show archived results"
            control={<Checkbox size="small" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />}
            slotProps={{ typography: { sx: { fontSize: '0.85rem' } } }}
            sx={{ mr: 0 }}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        {onSave ? (
          <>
            <Button variant="contained" onClick={() => { onSave(chosen); onClose(); }}>Save</Button>
            <Button variant="outlined" onClick={onClose}>Cancel</Button>
          </>
        ) : <Button variant="outlined" onClick={onClose}>Close</Button>}
      </DialogActions>
    </Dialog>
  );
}
