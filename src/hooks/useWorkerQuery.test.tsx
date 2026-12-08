// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { useWorkerQuery, type WorkerQuery } from './useWorkerQuery';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let latest: WorkerQuery<string>;
let answers: ((value: string) => void)[];

function Probe({ id }: { id: string }) {
  latest = useWorkerQuery(id, () => new Promise<string>((resolve) => answers.push(resolve)));
  return null;
}

beforeEach(() => {
  answers = [];
  root = createRoot(document.createElement('div'));
  act(() => root.render(<Probe id="a" />));
});
afterEach(() => act(() => root.unmount()));

const answer = (index: number, value: string) => act(async () => answers[index]?.(value));

it('ignores a slow answer after the key changed', async () => {
  act(() => root.render(<Probe id="b" />));
  await answer(1, 'new');
  await answer(0, 'old');
  expect(latest.view).toMatchObject({ state: 'ready', data: 'new' });
});

it('ignores a slow answer after a reload', async () => {
  act(() => latest.reload());
  await answer(1, 'new');
  await answer(0, 'old');
  expect(latest.view).toMatchObject({ state: 'ready', data: 'new' });
});

it('asks once more after a refresh that arrives while a request is in flight', async () => {
  act(() => latest.refresh());
  expect(answers).toHaveLength(1);
  await answer(0, 'first');
  expect(answers).toHaveLength(2);
  await answer(1, 'second');
  expect(latest.view).toMatchObject({ state: 'ready', data: 'second' });
});
