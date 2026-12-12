// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { CourseCurriculum } from "./CourseCurriculum";
import { getCourseContentLessons } from "../utils/contentLessons";
import type { CourseLesson, CourseSection, LessonFormat } from "@/types/courses";
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string, options?: {count?: number}) => `${key}${options?.count === undefined ? "" : `:${options.count}`}` }) }));
vi.mock("@/i18n", () => ({ default: { language: "vi", t: (key: string) => key } }));
it.each([true,false])("shows only content lessons in the %s section layout", hasSections => {
 const formats: LessonFormat[]=["article","video","quiz","practice","code_exercise"];
 const lessons=formats.map((format,index)=>({id:String(index),title:`Lesson ${format}`,lesson_format:format,published:true,duration_seconds:0}) as CourseLesson);
 const contentLessons=getCourseContentLessons(lessons);
 const container=document.createElement("div"), root=createRoot(container);
 try {
  act(()=>root.render(<MemoryRouter><CourseCurriculum courseId="course" visibleLessonGroups={[{section:{id:"section",title:"Section"} as CourseSection,lessons:contentLessons}]} isPaidUpfront={false} isPreviewOnlyCurriculum={false} hasSections={hasSections} /></MemoryRouter>));
  for(const format of ["article","video"])expect(container.textContent).toContain(`Lesson ${format}`);
  for(const format of ["quiz","practice","code_exercise"])expect(container.textContent).not.toContain(`Lesson ${format}`);
  }finally{act(()=>root.unmount());}
});
it("links each lesson row to its lesson in the learn page", () => {
 const lessons=[{id:"lesson-1",title:"Lesson one",lesson_format:"article",published:true,duration_seconds:0}] as CourseLesson[];
 const container=document.createElement("div"), root=createRoot(container);
 try {
  act(()=>root.render(<MemoryRouter><CourseCurriculum courseId="course" visibleLessonGroups={[{section:{id:"section",title:"Section"} as CourseSection,lessons}]} isPaidUpfront={false} isPreviewOnlyCurriculum={false} /></MemoryRouter>));
  const row=container.querySelector('[data-slot="action"]:not([aria-expanded])');
  expect(row?.tagName).toBe("A");
  expect(row?.getAttribute("href")).toBe("/study/course/lesson/lesson-1");
 }finally{act(()=>root.unmount());}
});
