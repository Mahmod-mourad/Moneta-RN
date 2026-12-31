/** What a person writes on a transaction, from the screens to a bank that keeps notes. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';

import { listenToAnnouncements } from '@/design-system/test-announcements';

import { row, show } from '../test-screens';
import { NotesScreen } from './NotesScreen';
import { TransactionScreen } from './TransactionScreen';
import { TransactionsScreen } from './TransactionsScreen';

const ROWS = { rows: { a: [{ at: 2, merchant: 'Bakery' }, { at: 1 }] } };
const ID = 'a-002';

/** The three screens, one at a time, as the routes connect them. */
function Tab() {
  const [place, setPlace] = useState<'list' | 'one' | 'notes'>('list');
  const go = (next: typeof place) => () => {
    setPlace(next);
  };
  if (place === 'notes') return <NotesScreen id={ID} onDone={go('one')} />;
  if (place === 'one') return <TransactionScreen id={ID} onEdit={go('notes')} />;
  return <TransactionsScreen onOpen={go('one')} onFilter={jest.fn()} />;
}

async function openEditor(language: 'en' | 'ar' = 'en') {
  const all = await show(<Tab />, { ...ROWS, language });
  await fireEvent.press(await row(ID));
  await fireEvent.press(await screen.findByTestId('edit-notes'));
  await screen.findByTestId('note');
  return all;
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(id), text);

it('shows at once what was written, and says when the bank has it', async () => {
  const { notes, notesBank } = await openEditor();
  await type('note', 'Lunch with Sam');
  await type('new-tag', 'work');
  await press('add-tag');
  expect(screen.getByTestId('tag-work')).toBeOnTheScreen();
  // Never added, but typed: Save takes it too.
  await type('new-tag', 'friends');
  await press('save-notes');

  expect(await screen.findByTestId('shown-note')).toHaveTextContent(/Lunch with Sam/);
  expect(screen.getByTestId('shown-tags')).toHaveTextContent(/work, friends/);
  expect(screen.getByText(/goes to your bank when there is a connection/)).toBeOnTheScreen();
  await act(() => {
    notes.sync.open();
  });
  expect(await screen.findByText(/Saved with your bank/)).toBeOnTheScreen();
  expect(notesBank.copy(ID)).toEqual({
    note: 'Lunch with Sam',
    tags: ['work', 'friends'],
    category: null,
    version: 1,
  });
});

it('takes another category, and the one of the bank back', async () => {
  const { notes, notesBank } = await openEditor();
  await press('category-Rent');
  await press('save-notes');
  expect(await screen.findByText('Rent')).toBeOnTheScreen();
  await act(() => {
    notes.sync.open();
  });
  await waitFor(() => {
    expect(notesBank.copy(ID).category).toBe('Rent');
  });
  await press('edit-notes');
  await fireEvent.press(await screen.findByTestId('category-bank'));
  await press('save-notes');
  await waitFor(() => {
    expect(notesBank.copy(ID).category).toBeNull();
  });
});

it('refuses a tag that is there, in words', async () => {
  const announced = listenToAnnouncements();
  await openEditor();
  await type('new-tag', 'work');
  await press('add-tag');
  await type('new-tag', 'Work');
  await press('add-tag');
  expect(screen.getByText('“Work” is there already.')).toBeOnTheScreen();
  expect(announced()).toContain('“Work” is there already.');
  await fireEvent.press(screen.getByRole('button', { name: 'Remove the tag work' }));
  expect(screen.queryByTestId('tag-work')).toBeNull();
});

it('stays open with the words when the phone cannot save them', async () => {
  const { file } = await openEditor();
  await type('note', 'Lunch');
  file.failOn = 'INSERT INTO annotation_edits';
  await press('save-notes');
  expect(await screen.findByText('This phone could not save it. Try again.')).toBeOnTheScreen();
  file.failOn = null;
  await press('save-notes');
  expect(await screen.findByTestId('shown-note')).toHaveTextContent(/Lunch/);
});

it('marks the row in the list, and says how many wait for a connection', async () => {
  const { notes, notesBank } = await show(
    <TransactionsScreen onOpen={jest.fn()} onFilter={jest.fn()} />,
    ROWS,
  );
  await row(ID);
  notesBank.fault = () => 'offline';
  await act(async () => {
    notes.sync.open();
    await notes.save(
      ID,
      { note: '', tags: [], category: null },
      { note: 'x', tags: [], category: null },
    );
  });
  expect(await screen.findByText(/Not sent yet/)).toBeOnTheScreen();
  expect(await screen.findByTestId('notes-waiting')).toHaveTextContent(/on 1 transaction waits/);
  notesBank.fault = () => null;
  await act(() => {
    notes.sync.start();
  });
  await waitFor(() => {
    expect(screen.queryByText(/Not sent yet/)).toBeNull();
  });
  expect(screen.queryByTestId('notes-waiting')).toBeNull();
});

describe('a note that was changed in two places', () => {
  async function inConflict() {
    const all = await openEditor();
    await type('note', 'mine');
    await press('save-notes');
    await screen.findByTestId('shown-note');
    all.notesBank.write(ID, { note: 'theirs', tags: ['home'] });
    await act(() => {
      all.notes.sync.open();
    });
    await screen.findByTestId('notes-conflict');
    return all;
  }

  it('is a question with both versions, and the choice goes to the bank', async () => {
    const { notesBank } = await inConflict();
    expect(screen.getByTestId('version-mine')).toHaveTextContent(/From this phone.*mine/s);
    expect(screen.getByTestId('version-theirs')).toHaveTextContent(/other device.*theirs.*home/s);
    expect(screen.getByTestId('keep-version')).toBeDisabled();
    await press('version-mine');
    await press('keep-version');
    expect(await screen.findByTestId('shown-note')).toHaveTextContent(/mine/);
    await waitFor(() => {
      expect(notesBank.copy(ID)).toMatchObject({ note: 'mine', tags: ['home'], version: 2 });
    });
  });

  it('is asked again when the other version changed meanwhile', async () => {
    const { notes, notesBank } = await inConflict();
    const settle = jest.spyOn(notes, 'settle').mockResolvedValueOnce(false);
    await press('version-theirs');
    await press('keep-version');
    expect(await screen.findByText(/has just changed. Look at both again/)).toBeOnTheScreen();
    expect(screen.getByTestId('keep-version')).toBeDisabled();
    settle.mockRestore();
    await press('version-theirs');
    await press('keep-version');
    expect(await screen.findByTestId('shown-note')).toHaveTextContent(/theirs/);
    expect(notesBank.copy(ID)).toMatchObject({ note: 'theirs', version: 1 });
  });

  it('is found from the list', async () => {
    const onOpen = jest.fn();
    const { notes, notesBank } = await show(
      <TransactionsScreen onOpen={onOpen} onFilter={jest.fn()} />,
      ROWS,
    );
    await row(ID);
    notesBank.write(ID, { note: 'theirs' });
    const none = { note: '', tags: [], category: null };
    await act(async () => {
      await notes.save(ID, none, { ...none, note: 'mine' });
      notes.sync.open();
    });
    expect(await screen.findByText(/Which version\?/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Look at it' }));
    expect(onOpen).toHaveBeenCalledWith(ID);
  });
});

it('offers another try, or to give up, when the bank refuses', async () => {
  const { notes, notesBank } = await openEditor('ar');
  notesBank.refusal = { kind: 'validation', status: 400, code: null };
  await type('note', 'غداء');
  await press('save-notes');
  await screen.findByTestId('shown-note');
  await act(() => {
    notes.sync.open();
  });
  expect(await screen.findByText(/لم يقبل البنك ما كتبته/)).toBeOnTheScreen();
  await press('discard-notes');
  await waitFor(() => {
    expect(screen.queryByTestId('shown-note')).toBeNull();
  });
  expect(screen.queryByTestId('notes-refused')).toBeNull();
});
