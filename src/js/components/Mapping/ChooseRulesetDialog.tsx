import Close from '@mui/icons-material/Close';
import { Box, Button, Checkbox, Chip, Dialog, DialogContent, FormControlLabel, InputAdornment, TextField, Tooltip, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { useState } from 'react';
import styled from 'styled-components';
import { renderLog } from '../../common/utils/logging';
import type { RulesetSummary } from '../../react-query/apiTypes';
import { useApi } from '../../react-query/RosterQuery';
import { listedRulesets } from '../../utils/rulesetUtils';
import { setShowRulesetModal } from '../Navigation/AppModals';
import { divider, navy, textSecondary } from '../Style/consoleTheme';
import { CloseButton, ModalFooter, ModalTitle, ScrollBox } from '../Style/dialogStyles';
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
      <ModalTitle>
        {onSave ? `Choose Ruleset${target ? ` for ${target}` : ''}` : 'Rulesets'}
        <Tooltip title="Close">
          <CloseButton onClick={onClose}>
            <Close />
          </CloseButton>
        </Tooltip>
      </ModalTitle>
      <DialogContent>
        <SearchField
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          fullWidth
          size="small"
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }}
        />
        <ListNote>
          {onSave ? 'Existing rulesets. Ticked ones run in the order they were ticked.' : 'Existing rulesets.'}
        </ListNote>
        {!rulesets.data ? <Pending query={rulesets} /> : (
          <ScrollBox $maxHeight={320}>
            {listed.length === 0 && <EmptyNote>{emptyNote}</EmptyNote>}
            {listed.map((r) => {
              const order = chosen.indexOf(r.rulesetId);
              return (
                <RulesetRow key={r.rulesetId} $faded={!r.isActive}>
                  {onSave && <Order>{order >= 0 ? `${order + 1}.` : ''}</Order>}
                  <RulesetName $roomy={!onSave}>{r.name}</RulesetName>
                  {!r.isActive && <StatusChip label={r.missing ? 'deleted' : 'archived'} size="small" />}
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
                      <SelectLabel>Select ruleset</SelectLabel>
                    </>
                  )}
                  {r.missing ?
                    <EditSpace /> :
                    <SmallText><LinkButton onClick={() => setShowRulesetModal(true, { rulesetId: r.rulesetId, sampleValues, sampleStateCode })}>Edit</LinkButton></SmallText>}
                </RulesetRow>
              );
            })}
          </ScrollBox>
        )}
        <ListFooter>
          <LinkButton onClick={() => setShowRulesetModal(true, { sampleValues, sampleStateCode })}>+ Add rule</LinkButton>
          <ArchivedToggle
            label="Show archived results"
            control={<Checkbox size="small" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />}
          />
        </ListFooter>
      </DialogContent>
      <ModalFooter>
        {onSave ? (
          <>
            <Button variant="contained" onClick={() => { onSave(chosen); onClose(); }}>Save</Button>
            <Button variant="outlined" onClick={onClose}>Cancel</Button>
          </>
        ) : <Button variant="outlined" onClick={onClose}>Close</Button>}
      </ModalFooter>
    </Dialog>
  );
}

const SearchField = styled(TextField)`
  margin-top: 8px;
`;

const ListNote = styled(Typography)`
  color: ${textSecondary};
  font-size: 0.8rem;
  font-style: italic;
  margin-top: 16px;
  margin-bottom: 4px;
`;

const EmptyNote = styled(Typography)`
  color: ${textSecondary};
  padding: 12px;
`;

const RulesetRow = styled('div')<{ $faded: boolean }>`
  display: flex;
  align-items: center;
  padding: 2px 12px;
  border-bottom: 1px solid ${divider};
  opacity: ${({ $faded }) => ($faded ? 0.55 : 1)};

  &:last-child {
    border-bottom: 0;
  }
`;

const Order = styled('span')`
  width: 28px;
  color: ${textSecondary};
  font-size: 0.85rem;
`;

const RulesetName = styled(Typography)<{ $roomy: boolean }>`
  flex: 1;
  font-size: 1.05rem;
  padding: ${({ $roomy }) => ($roomy ? '6px 0' : '0')};
`;

const StatusChip = styled(Chip)`
  margin-right: 8px;
`;

const SelectLabel = styled(Typography)`
  color: ${navy};
  font-size: 0.75rem;
  width: 90px;
`;

const EditSpace = styled('span')`
  width: 24px;
`;

const SmallText = styled('span')`
  font-size: 0.75rem;
`;

const ListFooter = styled(Box)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
`;

const ArchivedToggle = styled(FormControlLabel)`
  margin-right: 0;

  & .MuiFormControlLabel-label {
    font-size: 0.85rem;
  }
`;
