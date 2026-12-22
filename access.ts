import { vault } from "./vault";
import { review } from "./api/review";
import { workspace, sampleProject, type RecordData } from "./src/records";

// The Windows edition keeps every project in one encrypted local database.
export function createWorkspace(root: string) {
  const disk = vault<RecordData[]>(root, () => [sampleProject()]);
  const handle = workspace(
    {
      all: async () => disk.data,
      async put(record, expected) {
        const old = disk.data.find((r) => r.id === record.id);
        if ((old?.history.length || 0) !== expected) return false;
        disk.commit(
          old
            ? disk.data.map((r) => (r === old ? record : r))
            : [...disk.data, record],
        );
        return true;
      },
      async remove(id) {
        disk.commit(disk.data.filter((r) => r.id !== id));
      },
    },
    async (body) => {
      if (!body)
        return { code: 200, data: { available: !!process.env.GROQ_API_KEY } };
      const { code, ...data } = await review(body, "localhost");
      return { code, data };
    },
  );
  return { handle, close: disk.close };
}
