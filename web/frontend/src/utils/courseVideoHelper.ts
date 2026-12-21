const TOPIC_VIDEOS: Array<{ re: RegExp; urls: string[] }> = [
  { re: /django/i, urls: ["https://www.youtube.com/watch?v=F5mRW0jo-U4", "https://www.youtube.com/watch?v=UJwXVKeXtAk"] },
  { re: /react|nextjs|next\.js|frontend/i, urls: ["https://www.youtube.com/watch?v=SqcY0GlETPk", "https://www.youtube.com/watch?v=bMknfKXIFA8"] },
  { re: /javascript|\bjs\b|es6|dom|typescript/i, urls: ["https://www.youtube.com/watch?v=PkZNo7MFNFg", "https://www.youtube.com/watch?v=W6NZfCO5SIk"] },
  { re: /node|express|backend/i, urls: ["https://www.youtube.com/watch?v=Oe421EPjeBE", "https://www.youtube.com/watch?v=TlB_eWDSMt4"] },
  { re: /python|flask|fastapi/i, urls: ["https://www.youtube.com/watch?v=_uQrJ0TkZlc", "https://www.youtube.com/watch?v=rfscVS0vtbw"] },
  { re: /sql|database|csdl|mysql|postgres|mongodb/i, urls: ["https://www.youtube.com/watch?v=HXV3zeQKqGY", "https://www.youtube.com/watch?v=7S_tz1z_5bA"] },
  { re: /business analyst|\bba\b|agile|scrum|brd|srs/i, urls: ["https://www.youtube.com/watch?v=Z9QbYZh1YXY", "https://www.youtube.com/watch?v=HXV3zeQKqGY"] },
  { re: /data|power bi|excel|analytics/i, urls: ["https://www.youtube.com/watch?v=AGrl-H87pRU", "https://www.youtube.com/watch?v=r-uOLxNrNk8"] },
  { re: /git|github/i, urls: ["https://www.youtube.com/watch?v=RGOj5yH7evk", "https://www.youtube.com/watch?v=8JJ101D3knE"] },
  { re: /java\b/i, urls: ["https://www.youtube.com/watch?v=eIrMbAQSU34", "https://www.youtube.com/watch?v=xk4_1vDrzzo"] },
  { re: /c\+\+|cpp/i, urls: ["https://www.youtube.com/watch?v=vLnPwxZdW4Y", "https://www.youtube.com/watch?v=8jLOx1hD3_o"] },
  { re: /docker|devops|cloud|kubernetes/i, urls: ["https://www.youtube.com/watch?v=3c-iBn73dDE", "https://www.youtube.com/watch?v=fqMOX6JJhGo"] },
  { re: /ai|machine learning|deep learning|trí tuệ nhân tạo/i, urls: ["https://www.youtube.com/watch?v=i_LwzRVP7bg", "https://www.youtube.com/watch?v=NWONeJKn6kc"] },
  { re: /html|css|web/i, urls: ["https://www.youtube.com/watch?v=kUMe1FH4CHE", "https://www.youtube.com/watch?v=G3e-cpL7ofc"] },
];

/**
 * Pick a topic-appropriate YouTube tutorial URL for a course based on its title and primary topic.
 */
export function pickCourseYoutubeUrl(courseTitle = "", topic = "", index = 0): string {
  const text = `${courseTitle} ${topic}`.toLowerCase();
  const matched = TOPIC_VIDEOS.find((t) => t.re.test(text));
  const pool = matched ? matched.urls : ["https://www.youtube.com/watch?v=zOjov-2OZ0E", "https://www.youtube.com/watch?v=kUMe1FH4CHE"];
  return pool[index % pool.length];
}

/**
 * Resolve a single video URL for a course lecture, replacing generic HTML fallback URLs on non-HTML courses.
 */
export function resolveCourseVideoUrl(rawUrl: string | undefined, courseTitle = "", topic = ""): string {
  const trimmed = String(rawUrl || "").trim();
  const isHtmlCourse = /\bhtml\b|\bcss\b/i.test(`${courseTitle} ${topic}`);
  const isGenericHtmlFallback = trimmed.includes("kUMe1FH4CHE") && !isHtmlCourse;
  if (!trimmed || isGenericHtmlFallback) {
    return pickCourseYoutubeUrl(courseTitle, topic, 0);
  }
  return trimmed;
}

