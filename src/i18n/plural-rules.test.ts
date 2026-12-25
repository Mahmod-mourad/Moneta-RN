it('leaves a platform that has plural rules alone', () => {
  const ofNode = Intl.PluralRules;
  jest.requireActual('./plural-rules');
  expect(Intl.PluralRules).toBe(ofNode);
});
