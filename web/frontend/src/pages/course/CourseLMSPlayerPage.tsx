import { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { udemyCourseService } from "@/services/course/udemyCourse.service";
import type { UdemyCourse } from "@/types";

export default function CourseLMSPlayerPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<UdemyCourse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "notes" | "announcements" | "reviews" | "qa">("overview");
  const [playlistOpen, setPlaylistOpen] = useState(true);
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({});
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentLectureIndex, setCurrentLectureIndex] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    async function load() {
      if (!courseId) return;
      setLoading(true);
      const data = await udemyCourseService.getCourseLMSData(courseId);
      setCourse(data);
      setLoading(false);
    }
    load();
  }, [courseId]);

  useEffect(() => {
    if (!course) return;
    const map: Record<number, boolean> = {};
    course.sections.forEach((_, i) => (map[i] = true));
    setOpenSections(map);
  }, [course]);

  if (loading) return <div className="min-h-[300px] flex items-center justify-center">Loading...</div>;
  if (!course) return <div className="min-h-[300px] flex items-center justify-center">Khóa học không tồn tại</div>;

  const currentSection = course.sections[currentSectionIndex] || course.sections[0];
  const currentLecture = currentSection?.lectures?.[currentLectureIndex] || null;

  const getYouTubeEmbed = (url?: string) => {
    if (!url) return null;
    const reg = /^.*(youtu.be\/|v\/|u\/\\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const m = url.match(reg);
    return m && m[2].length === 11 ? `https://www.youtube.com/embed/${m[2]}?rel=0` : null;
  };

  const youtube = getYouTubeEmbed(currentLecture?.videoUrl || course.previewVideoUrl || "");

  const handleSelectLecture = (sIdx: number, lIdx: number) => {
    setCurrentSectionIndex(sIdx);
    setCurrentLectureIndex(lIdx);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 py-6">
        {/* Top player + right playlist area */}
        <div className="rounded-[20px] overflow-hidden bg-black border border-slate-800 shadow-xl">
          <div className="flex">
            <div className="flex-1">
              <div className="relative">
                {youtube ? (
                  <iframe src={youtube} className="w-full aspect-video" title={currentLecture?.title || course.title} allowFullScreen />
                ) : (
                  <video ref={videoRef} controls className="w-full aspect-video bg-black">
                    <source src={currentLecture?.videoUrl || course.previewVideoUrl} />
                  </video>
                )}
                {/* Control overlay (visual only) */}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent">
                  <div className="max-w-[1100px] mx-auto flex items-center gap-4">
                    <button className="px-3 py-1 bg-white/10 text-white rounded">Play</button>
                    <div className="flex-1">
                      <div className="h-2 bg-slate-700 rounded overflow-hidden">
                        <div className="h-2 bg-[#6b46ff] w-1/4" />
                      </div>
                      <div className="text-[12px] text-slate-300 mt-1">0:15 / 0:53</div>
                    </div>
                    <div className="text-sm text-slate-300">1x</div>
                  </div>
                </div>
              </div>

              {/* Tab bar */}
              <div className="bg-white text-slate-900 px-6 py-3 flex items-center gap-6">
                <button onClick={() => setActiveTab("overview")} className={`py-2 ${activeTab === "overview" ? "border-b-2 border-[#5624d0] text-[#5624d0]" : "text-slate-600"}`}>
                  Overview
                </button>
                <button onClick={() => setActiveTab("notes")} className={`py-2 ${activeTab === "notes" ? "border-b-2 border-[#5624d0] text-[#5624d0]" : "text-slate-600"}`}>
                  Notes
                </button>
                <button onClick={() => setActiveTab("announcements")} className={`py-2 ${activeTab === "announcements" ? "border-b-2 border-[#5624d0] text-[#5624d0]" : "text-slate-600"}`}>
                  Announcements
                </button>
                <button onClick={() => setActiveTab("reviews")} className={`py-2 ${activeTab === "reviews" ? "border-b-2 border-[#5624d0] text-[#5624d0]" : "text-slate-600"}`}>
                  Reviews
                </button>
                <div className="ml-auto text-xs text-slate-500">{course.title}</div>
              </div>

              {/* Tab content */}
              <div className="bg-white text-slate-900 p-6">
                {activeTab === "overview" && (
                  <div>
                    <h3 className="text-xl font-bold">{currentLecture?.title || course.title}</h3>
                    <p className="text-sm text-slate-700 mt-2">{course.description}</p>
                  </div>
                )}

                {activeTab === "notes" && (
                  <div>
                    <h3 className="font-bold">Notes</h3>
                    <p className="text-sm text-slate-700">Ghi chú của bạn sẽ xuất hiện ở đây.</p>
                  </div>
                )}

                {activeTab === "announcements" && (
                  <div>
                    <h3 className="font-bold">Announcements</h3>
                    <p className="text-sm text-slate-700">Thông báo khóa học.</p>
                  </div>
                )}

                {activeTab === "reviews" && (
                  <div>
                    <h3 className="font-bold">Reviews</h3>
                    <p className="text-sm text-slate-700">Đánh giá của học viên.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Playlist drawer (right) */}
            {playlistOpen && (
              <aside className="w-96 border-l border-slate-800 bg-[#1c1d1f]">
                <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Course content</h4>
                  <button onClick={() => setPlaylistOpen(false)} className="text-slate-400">Close</button>
                </div>
                <div className="p-4 overflow-y-auto max-h-[60vh] space-y-3 text-slate-300">
                  {course.sections.map((sec, sIdx) => (
                    <div key={sec.id || sIdx}>
                      <div className="flex items-center justify-between text-sm font-semibold text-slate-200 mb-2">
                        <button
                          onClick={() => setOpenSections((s) => ({ ...s, [sIdx]: !s[sIdx] }))}
                          className="flex items-center gap-3 w-full text-left"
                        >
                          <span className="text-slate-300">{openSections[sIdx] ? '▾' : '▸'}</span>
                          <span className="truncate">{sec.title}</span>
                        </button>
                        <span className="text-[12px] text-slate-400">{sec.lectures.length} bài</span>
                      </div>
                      {openSections[sIdx] && (
                        <div className="space-y-1">
                          {sec.lectures.map((lec, lIdx) => {
                            const isActive = currentSectionIndex === sIdx && currentLectureIndex === lIdx;
                            return (
                              <button key={lec.id} onClick={() => handleSelectLecture(sIdx, lIdx)} className={`w-full text-left px-3 py-2 rounded ${isActive ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-900'}`}>
                                <div className="flex items-center justify-between">
                                  <div className="truncate">{lec.title}</div>
                                  <div className="text-[11px] text-slate-500">{lec.duration || ''}</div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </aside>
            )}
            {!playlistOpen && (
              <div className="w-12 flex items-center justify-center bg-[#0b0b0b] border-l border-slate-800">
                <button onClick={() => setPlaylistOpen(true)} className="text-slate-400 rotate-0">Open</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
