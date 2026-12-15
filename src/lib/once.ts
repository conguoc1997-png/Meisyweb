// Chạy 1 việc đúng 1 lần cho mỗi instance server (ví dụ ALTER TABLE ... IF NOT EXISTS).
// Nếu lỗi thì bỏ ghi nhớ để lần sau thử lại.
const done = new Map<string, Promise<void>>();

export function once(key: string, fn: () => Promise<void>): Promise<void> {
  let p = done.get(key);
  if (!p) {
    p = fn().catch((e) => {
      done.delete(key);
      throw e;
    });
    done.set(key, p);
  }
  return p;
}
