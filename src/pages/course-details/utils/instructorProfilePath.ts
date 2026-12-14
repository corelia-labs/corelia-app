/** Hồ sơ công khai theo username; giảng viên chưa có username thì về trang giảng viên. */
export function instructorProfilePath(
  person?: { id: string; role?: string | null; username?: string | null } | null,
) {
  if (person?.username) return `/${encodeURIComponent(person.username)}`;
  return person?.role === "instructor" ? `/instructors/${person.id}` : undefined;
}
