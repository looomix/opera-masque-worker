// KV 键名统一常量：store / auth / index / diagnose 共用，避免字符串硬编码漂移
export const K_WARP = "warp:device";
export const K_WARP_INNER = "warp:device:inner";
export const K_WARP_CD = "warp:cooldown";
export const K_CFG = "config:yaml";
export const K_STATE = "state:meta";
export const K_ERR = "config:lastError";
export const K_CRED = "auth:cred";
export const K_SET = "settings";
export const K_CLAIM = "auth:claim";
export const K_LOCK = "rebuild:lock";
export const K_LANDINGS = "opera:landings";
export const K_LOGS = "logs:audit";
export const K_TOKENS = "auth:tokens";
export const K_TOKEN_EXP = "auth:defaultExp"; // 关闭「主令牌永不过期」时持久化的默认令牌过期时间（ms）

/** 重置全部数据时需要删除的固定键（限速键 rl:* 另行按前缀清理） */
export const RESET_KEYS = [
  K_CRED, K_SET, K_WARP, K_WARP_INNER, K_WARP_CD, K_CFG, K_STATE, K_ERR,
  K_LOCK, K_LANDINGS, K_LOGS, K_TOKENS, K_CLAIM, K_TOKEN_EXP
];