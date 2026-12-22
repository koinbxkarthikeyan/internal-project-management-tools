import { describe, expect, it } from "vitest";
import { detectLang } from "./highlight";

describe("detectLang", () => {
  it.each([
    ['{"a": 1, "b": [2]}', "json"],
    ["const x = () => 1;", "javascript"],
    ["interface User { id: number }", "typescript"],
    ["def add(a, b):\n    return a + b", "python"],
    ["SELECT id FROM users WHERE id = 1", "sql"],
    ["<div class=\"a\">hi</div>", "html"],
    [".a { color: red; }", "css"],
    ["#include <stdio.h>\nint main() {}", "c"],
    ["<?php echo $x;", "php"],
    ["just some text", ""],
  ])("%s", (code, lang) => expect(detectLang(code)).toBe(lang));
});
