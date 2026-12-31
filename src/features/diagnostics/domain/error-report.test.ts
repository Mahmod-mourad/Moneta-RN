import { describeError, textOf, type ErrorReport } from './error-report';

function thrown(error: Error, stack: string): Error {
  error.stack = stack;
  return error;
}

describe('what is kept of an error', () => {
  it('is its class and the places in the code', () => {
    const stack = [
      'TypeError: x is not a function',
      '    at formatRow (address at /var/containers/Bundle/Application/1F2E/MonetaRN.app/main.jsbundle:1:48213)',
      '    at anonymous (address at index.android.bundle:1:9)',
      '    at forEach (native)',
      '    at http://localhost:8081/src/app/_layout.bundle//&platform=ios&dev=true:12:7',
    ].join('\n');
    expect(describeError(thrown(new TypeError('x is not a function'), stack))).toEqual({
      name: 'TypeError',
      frames: [
        'at formatRow (address at main.jsbundle:1:48213)',
        'at anonymous (address at index.android.bundle:1:9)',
        'at anonymous (_layout.bundle:12:7)',
      ],
    });
  });

  it('is never the message, also when that looks like a stack', () => {
    const message = 'Sam Weber\n    at DE89370400440532013000 (amount/1250.50:1:2)';
    const error = thrown(new Error(message), `Error: ${message}\n    at send (main.jsbundle:1:5)`);
    const kept = describeError(error);
    expect(kept).toEqual({ name: 'Error', frames: ['at send (main.jsbundle:1:5)'] });
    expect(JSON.stringify(kept)).not.toMatch(/Weber|DE89|1250/);
  });

  it('is not a name that somebody made up', () => {
    const error = new Error('');
    error.name = 'Sam Weber, 1,250.50 EUR';
    expect(describeError(error).name).toBe('Error');
  });

  it('is at most twenty places', () => {
    const lines = Array.from(
      { length: 50 },
      (_, row) => `    at f (main.jsbundle:1:${String(row)})`,
    );
    const error = thrown(new Error('deep'), `Error: deep\n${lines.join('\n')}`);
    expect(describeError(error).frames).toHaveLength(20);
  });

  it.each(['1250.50', null, undefined, { name: 'Sam' }])('is nothing of a thrown %j', (value) => {
    expect(describeError(value)).toEqual({ name: 'NotAnError', frames: [] });
  });
});

it('is written as text that metro-symbolicate can read', () => {
  const report: ErrorReport = {
    at: '2026-12-31T12:00:00.000Z',
    kind: 'crash',
    name: 'TypeError',
    frames: ['at f (address at main.jsbundle:1:5)'],
    requestId: null,
    app: '0.1.0',
    system: 'ios 27.2',
  };
  expect(textOf([report, { ...report, requestId: 'id-1', frames: [] }])).toBe(
    [
      '2026-12-31T12:00:00.000Z crash TypeError',
      'Moneta 0.1.0, ios 27.2',
      'last request: none',
      '    at f (address at main.jsbundle:1:5)',
      '',
      '2026-12-31T12:00:00.000Z crash TypeError',
      'Moneta 0.1.0, ios 27.2',
      'last request: id-1',
    ].join('\n'),
  );
});
