import { Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useState } from 'react';
import { renderLog } from '../../common/utils/logging';
import type { RulesetSummary } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { setShowRulesetModal } from '../Navigation/AppModals';
import LinkButton from '../Widgets/LinkButton';
import Pending from '../Widgets/Pending';

interface Props {
  /** The WeVote field the rulesets are for, shown in the title. */
  target: string;
  rulesetIds: number[];
  /** Values the Add Ruleset dialog tests new rules on. */
  sampleValues: string[];
  onSave: (rulesetIds: number[]) => void;
  onClose: () => void;
}

/** The ruleset's name, or a note when the list no longer has it. */
export function rulesetName (rulesets: RulesetSummary[] | undefined, rulesetId: number): string {
  return rulesets?.find((r) => r.rulesetId === rulesetId)?.name ?? `Ruleset ${rulesetId}`;
}

/**
 * The wireframe's "Choose Ruleset" modal: picks the saved rulesets a field runs, in the order they are ticked.
 * Archived rulesets can't be added, but one the field already runs stays listed, greyed, so it can be removed.
 */
export default function ChooseRulesetDialog ({ target, rulesetIds, sampleValues, onSave, onClose }: Props) {
  renderLog('ChooseRulesetDialog');
  const rulesets = useApi<RulesetSummary[]>('/rulesets?summary=true');
  const [chosen, setChosen] = useState<number[]>(rulesetIds);
  const [search, setSearch] = useState('');

  const wanted = search.trim().toLowerCase();
  const all = rulesets.data ?? [];
  // Chosen ones first, in the order they run, then the others that can still be added.
  const listed = [
    ...chosen.map((id) => all.find((r) => r.rulesetId === id) ?? { rulesetId: id, name: rulesetName(all, id), isActive: false }),
    ...all.filter((r) => r.isActive && !chosen.includes(r.rulesetId) && r.name.toLowerCase().includes(wanted)).sort((a, b) => a.name.localeCompare(b.name)),
  ];
  const toggle = (id: number) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ color: 'secondary.main', fontWeight: 500, fontSize: '1.4rem' }}>Choose Ruleset{target ? ` for ${target}` : ''}</DialogTitle>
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
          Existing rulesets. Ticked ones run in the order they were ticked.
        </Typography>
        {!rulesets.data ? <Pending query={rulesets} /> : (
          <Box sx={{ border: '1px solid', borderColor: 'divider', maxHeight: 320, overflowY: 'auto' }}>
            {listed.length === 0 && <Typography color="text.secondary" sx={{ p: 1.5 }}>{wanted ? 'No ruleset matches the search.' : 'No rulesets yet. Add one below.'}</Typography>}
            {listed.map((r) => {
              const order = chosen.indexOf(r.rulesetId);
              return (
                <Stack
                  key={r.rulesetId}
                  direction="row"
                  sx={{ alignItems: 'center', px: 1.5, py: 0.25, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 }, opacity: r.isActive ? 1 : 0.55 }}
                >
                  <Typography sx={{ width: 28, color: 'text.secondary', fontSize: '0.85rem' }}>{order >= 0 ? `${order + 1}.` : ''}</Typography>
                  <Typography sx={{ flex: 1, fontSize: '1.05rem' }}>{r.name}</Typography>
                  {!r.isActive && <Chip label="archived" size="small" sx={{ mr: 1 }} />}
                  <Checkbox
                    size="small"
                    checked={order >= 0}
                    // An archived ruleset can be taken off the field, not put back on.
                    disabled={!r.isActive && order < 0}
                    onChange={() => toggle(r.rulesetId)}
                    slotProps={{ input: { 'aria-label': `Select ruleset ${r.name}` } }}
                  />
                  <Typography color="secondary" sx={{ fontSize: '0.75rem', width: 90 }}>Select ruleset</Typography>
                </Stack>
              );
            })}
          </Box>
        )}
        <LinkButton sx={{ mt: 1 }} onClick={() => setShowRulesetModal(true, { sampleValues })}>+ Add rule</LinkButton>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="contained" onClick={() => { onSave(chosen); onClose(); }}>Save</Button>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}
