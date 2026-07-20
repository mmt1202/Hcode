import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRuntimeFixture } from "../../test/runtimeFixture";
import { FilesInspector } from "./FilesInspector";

afterEach(cleanup);

describe("FilesInspector", () => {
  it("navigates and previews files through real app-server FS actions", async () => {
    const user = userEvent.setup();
    const runtime = createRuntimeFixture();
    runtime.readFsDirectory = vi.fn()
      .mockResolvedValueOnce({ entries: [{ fileName: "src", isDirectory: true, isFile: false }] })
      .mockResolvedValueOnce({ entries: [{ fileName: "main.ts", isDirectory: false, isFile: true }] });
    runtime.readFsFile = vi.fn().mockResolvedValue({ dataBase64: btoa("export const hcode = true;\n") });

    render(<FilesInspector runtime={runtime} />);

    await user.click(await screen.findByRole("button", { name: "打开目录 src" }));
    expect(runtime.readFsDirectory).toHaveBeenLastCalledWith({ path: "D:/Hcode/src" });
    await user.click(await screen.findByRole("button", { name: "预览文件 main.ts" }));
    expect(runtime.readFsFile).toHaveBeenCalledWith({ path: "D:/Hcode/src/main.ts" });
    expect(await screen.findByText(/export const hcode = true/)).toBeInTheDocument();
  });
});
