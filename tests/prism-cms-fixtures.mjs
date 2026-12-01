export function sqliteD1(database) {
  function prepare(sql) {
    return {
      bind(...input) {
        const numbered = [];
        const normalized = sql.replace(/\?(\d+)/g, (_, index) => {
          numbered.push(input[Number(index) - 1]);
          return '?';
        });
        const values = (numbered.length ? numbered : input).map(value =>
          value instanceof ArrayBuffer ? new Uint8Array(value) : value);
        const query = database.prepare(normalized);
        const execute = () => ({ success: true, meta: query.run(...values) });
        return {
          first: async () => query.get(...values) ?? null,
          all: async () => ({ results: query.all(...values) }),
          execute,
          run: async () => execute(),
        };
      },
    };
  }
  return {
    prepare,
    async batch(statements) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const result = statements.map(item => item.execute());
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
