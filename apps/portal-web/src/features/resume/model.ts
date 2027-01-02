import { z } from 'zod';

const label = z.string().trim().min(1).max(500);
const photo = z.string().regex(/^photo-[0-9]{1,6}$/);
const entry = z.object({ time: label, org: label, role: label });
export const resumeSchema = z.object({
  name: label,
  nameEn: label,
  city: label,
  degree: label,
  title: label,
  focus: label,
  intro: label,
  email: z.string().email(),
  portrait: photo,
  skills: z.array(z.object({ title: label, text: label })),
  jobs: z.array(entry.extend({ tags: z.array(label), points: z.array(label) })),
  projects: z.array(z.object({ label, title: label, text: label, photo: photo.optional() })),
  education: z.array(entry.extend({ text: label })),
  research: label,
  paper: label,
  certificates: z
    .array(
      z.object({
        title: label,
        detail: label,
        category: label,
        images: z.array(z.string().regex(/^proof-[0-9]{1,6}$/)).min(1),
      }),
    )
    .min(1),
});
export type Profile = z.infer<typeof resumeSchema>;
export type Certificate = Profile['certificates'][number];

export function thumbnail(id: string) {
  return id.replace(/^proof-/, 'mini-');
}

export function filterCertificates(items: Certificate[], category: string, query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return items.filter((item) => {
    if (category && item.category !== category) return false;
    const text = [item.title, item.detail, item.category].join(' ').toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
