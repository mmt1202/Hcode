import { useEffect } from "react";

type SkillCategory = "all" | "development" | "content" | "analysis" | "design" | "productivity";

const categories: Array<{ id: SkillCategory; label: string }> = [
  { id: "all", label: "全部" },
  { id: "development", label: "开发工具" },
  { id: "content", label: "内容生成" },
  { id: "analysis", label: "分析研究" },
  { id: "design", label: "设计创作" },
  { id: "productivity", label: "效率工具" },
];

const categoryKeywords: Record<Exclude<SkillCategory, "all">, string[]> = {
  development: ["code", "coding", "developer", "frontend", "backend", "react", "python", "javascript", "typescript", "git", "api", "test", "debug", "algorithm", "代码", "开发", "编程", "测试", "调试", "算法", "组件"],
  content: ["write", "writing", "content", "copy", "video", "image", "story", "文章", "写作", "内容", "文案", "视频", "图像", "故事"],
  analysis: ["analysis", "research", "requirement", "data", "review", "audit", "分析", "研究", "需求", "数据", "审查", "审核"],
  design: ["design", "ui", "ux", "visual", "art", "canvas", "设计", "视觉", "界面", "艺术", "原型"],
  productivity: ["productivity", "brainstorm", "organize", "summary", "plan", "效率", "头脑风暴", "整理", "总结", "计划", "自动化"],
};

export function ComposerSkillsEnhancer() {
  useEffect(() => {
    let activeCategory: SkillCategory = "all";
    let scheduled = false;

    const categorize = (text: string): Exclude<SkillCategory, "all"> => {
      const normalized = text.toLowerCase();
      for (const [category, keywords] of Object.entries(categoryKeywords) as Array<[Exclude<SkillCategory, "all">, string[]]>) {
        if (keywords.some((keyword) => normalized.includes(keyword))) return category;
      }
      return "productivity";
    };

    const applyFilter = (picker: HTMLElement) => {
      const rows = [...picker.querySelectorAll<HTMLButtonElement>(".composer-resource-results > button")];
      let visible = 0;
      for (const row of rows) {
        const category = categorize(row.textContent ?? "");
        row.dataset.skillCategory = category;
        const show = activeCategory === "all" || activeCategory === category;
        row.hidden = !show;
        if (show) visible += 1;
      }
      let empty = picker.querySelector<HTMLElement>(".composer-skill-filter-empty");
      if (!empty) {
        empty = document.createElement("p");
        empty.className = "composer-skill-filter-empty";
        empty.textContent = "当前分类没有匹配的 Skill";
        picker.querySelector(".composer-resource-results")?.append(empty);
      }
      empty.hidden = visible > 0;
    };

    const enhance = () => {
      scheduled = false;
      for (const picker of document.querySelectorAll<HTMLElement>(".composer-resource-picker")) {
        const skillTab = [...picker.querySelectorAll<HTMLButtonElement>(".composer-resource-tabs button")]
          .find((button) => button.textContent?.trim() === "Skills");
        const active = skillTab?.getAttribute("aria-selected") === "true";
        let toolbar = picker.querySelector<HTMLElement>(".composer-skill-categories");
        if (!active) {
          toolbar?.remove();
          for (const row of picker.querySelectorAll<HTMLElement>(".composer-resource-results > button")) row.hidden = false;
          continue;
        }
        if (!toolbar) {
          toolbar = document.createElement("div");
          toolbar.className = "composer-skill-categories";
          toolbar.setAttribute("role", "toolbar");
          toolbar.setAttribute("aria-label", "Skill 分类");
          for (const category of categories) {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = category.label;
            button.dataset.category = category.id;
            button.setAttribute("aria-pressed", String(category.id === activeCategory));
            button.addEventListener("click", () => {
              activeCategory = category.id;
              for (const sibling of toolbar?.querySelectorAll<HTMLButtonElement>("button") ?? []) {
                sibling.setAttribute("aria-pressed", String(sibling.dataset.category === activeCategory));
              }
              applyFilter(picker);
            });
            toolbar.append(button);
          }
          picker.querySelector(".composer-resource-picker > header")?.insertAdjacentElement("afterend", toolbar);
        }
        for (const button of toolbar.querySelectorAll<HTMLButtonElement>("button")) {
          button.setAttribute("aria-pressed", String(button.dataset.category === activeCategory));
        }
        applyFilter(picker);
      }
    };

    const scheduleEnhance = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(enhance);
    };

    scheduleEnhance();
    const observer = new MutationObserver(scheduleEnhance);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return null;
}
