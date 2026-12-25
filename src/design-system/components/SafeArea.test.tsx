import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { DirectionProvider } from '../direction';
import { insetsOf } from '../test-insets';
import { SafeArea } from './SafeArea';
import { ScreenContainer } from './ScreenContainer';

/** A phone on its side: a notch on the left, system buttons on the right. */
const ON_ITS_SIDE = insetsOf(24, 48, 10, 59);
const TURNED_OVER = insetsOf(24, 59, 10, 48);

const phone = (
  insets: typeof ON_ITS_SIDE,
  children: ReactNode,
  direction: 'ltr' | 'rtl' = 'ltr',
) => (
  <SafeAreaInsetsContext value={insets}>
    <DirectionProvider direction={direction}>{children}</DirectionProvider>
  </SafeAreaInsetsContext>
);

const words = <Text>words</Text>;
const all = (
  <SafeArea testID="area" edges={['top', 'right', 'bottom', 'left']}>
    {words}
  </SafeArea>
);

it('stays in the native tree, where the header of iOS looks for the scroll view', async () => {
  await render(phone(ON_ITS_SIDE, all));
  expect(screen.getByTestId('area')).toHaveProp('collapsable', false);
});

it('keeps clear on each side, in both directions', async () => {
  await render(phone(ON_ITS_SIDE, all));
  const area = () => screen.getByTestId('area');
  expect(area()).toHaveStyle({
    paddingTop: 24,
    paddingBottom: 10,
    paddingStart: 59,
    paddingEnd: 48,
  });
  await screen.rerender(phone(ON_ITS_SIDE, all, 'rtl'));
  expect(area()).toHaveStyle({ paddingStart: 48, paddingEnd: 59 });
});

it('makes new room when the phone is turned', async () => {
  await render(phone(ON_ITS_SIDE, all));
  await screen.rerender(phone(TURNED_OVER, all));
  expect(screen.getByTestId('area')).toHaveStyle({ paddingStart: 48, paddingEnd: 59 });
});

it('leaves out the sides it was not given, and works without a provider', async () => {
  await render(
    phone(
      ON_ITS_SIDE,
      <SafeArea testID="area" edges={['left']}>
        {words}
      </SafeArea>,
    ),
  );
  const nothing = { paddingTop: 0, paddingBottom: 0, paddingEnd: 0 };
  expect(screen.getByTestId('area')).toHaveStyle({ ...nothing, paddingStart: 59 });
  await screen.rerender(all);
  expect(screen.getByTestId('area')).toHaveStyle({ ...nothing, paddingStart: 0 });
});

describe('a screen', () => {
  const sides = (testID: string) => {
    const { paddingTop, paddingBottom, paddingStart, paddingEnd } = (
      screen.getByTestId(testID).props['style'] as object[]
    ).at(-1) as Record<string, number>;
    return [paddingTop, paddingEnd, paddingBottom, paddingStart];
  };

  it('leaves the top and the bottom to the header and the tab bar', async () => {
    await render(phone(ON_ITS_SIDE, <ScreenContainer testID="screen">{words}</ScreenContainer>));
    expect(sides('screen')).toEqual([0, 0, 0, 0]);
    expect(sides('screen-scroll-content')).toEqual([0, 48, 0, 59]);
  });

  it('scrolls from side to side, with only the content clear of a notch', async () => {
    const edges = ['top', 'left', 'right'] as const;
    await render(
      phone(
        ON_ITS_SIDE,
        <ScreenContainer testID="screen" edges={edges}>
          {words}
        </ScreenContainer>,
      ),
    );
    expect(sides('screen')).toEqual([24, 0, 0, 0]);
    expect(sides('screen-scroll-content')).toEqual([0, 48, 0, 59]);
  });

  it('gives a list the whole width too', async () => {
    const list = (
      <ScreenContainer testID="screen" scrolls={false} edges={['bottom', 'left', 'right']}>
        {words}
      </ScreenContainer>
    );
    await render(phone(ON_ITS_SIDE, list));
    expect(sides('screen')).toEqual([0, 0, 10, 0]);
  });
});
