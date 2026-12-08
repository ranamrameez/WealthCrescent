import type { LinkSideConfig } from '../types/interEntityTransfer';

const remembered = new Map<string, Pick<LinkSideConfig, 'module' | 'ref' | 'currencyCode'>>();
const entityKey = (to: LinkSideConfig) => to.module + (to.ref ? `:${to.ref}` : '');

/** Best-effort form convenience held in memory only; never persists across reloads or accounts. */
export function rememberTransferSource(to: LinkSideConfig, from: LinkSideConfig) {
  remembered.set(entityKey(to), { module: from.module, ref: from.ref, currencyCode: from.currencyCode });
}

export function getLastTransferSource(to: LinkSideConfig): Pick<LinkSideConfig, 'module' | 'ref' | 'currencyCode'> | null {
  return remembered.get(entityKey(to)) ?? null;
}
\n/** Drop previous-account form defaults during auth transitions and sign-out. */\nexport function clearRememberedTransferSources(): void {\n  remembered.clear();\n}\n