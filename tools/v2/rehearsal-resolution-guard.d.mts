import type * as fs from 'node:fs';
/** Refuses a guarded process whose policy binds a native-closure auditor that is not enforcing in it. */
export function assertNativeEnforcement(
  data: { native_auditor?: string; native_auditor_sha256?: string; native_policy_sha256?: string },
  env?: Readonly<Record<string, string | undefined>>, io?: Pick<typeof fs, 'readFileSync' | 'statSync'>,
): void;
/** Node majors on which the guard is qualified to install. */
export const QUALIFIED_NODE_MAJORS: readonly number[];
/** Refuses an unqualified or unparseable Node version; defaults to the running interpreter. */
export function assertQualifiedNode(version?: string): void;
export function installResolutionGuard(data: unknown): Promise<void>;
/** AFLDB-ISSUE-414 N-1 (review RT LOW-3): `bind('crypto')` for the raw setEngine lock, failing closed. Undefined only
 * when `bind` is not a function, it throws ERR_ACCESS_DENIED, or (with `publicSetEngine` false) no own setEngine. */
export function nativeCryptoBinding(bind: unknown, publicSetEngine: boolean): object | undefined;
/** AFLDB-ISSUE-414: builtins a guarded process may not load (they map native code without process.dlopen). */
export const REFUSED_BUILTINS: readonly string[];
/** AFLDB-ISSUE-414 (review R414 LOW-2): the `code` every guard refusal carries. */
export const RESOLUTION_REFUSED_CODE: string;
