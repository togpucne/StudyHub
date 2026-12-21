import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { 
  Search, 
  BookOpen, 
  Eye, 
  CheckCircle2, 
  Globe, 
  User
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { flashcardService, FlashcardSetData } from "@/services/flashcard/flashcard.service";
import { toast } from "sonner";

export default function FlashcardSearchPage() {
  const [sets, setSets] = useState<FlashcardSetData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  // Search trigger on mount or filter change
  useEffect(() => {
    fetchPublicSets();
  }, [searchTerm]);

  const fetchPublicSets = async () => {
    setIsLoading(true);
    try {
      // Fetch all public sets
      const data = await flashcardService.getSets({
        search: searchTerm || undefined,
        visibility: "public"
      });
      setSets(data);
    } catch (err: any) {
      toast.error(err.message || "Lỗi khi tìm kiếm bộ thẻ");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Tìm kiếm thẻ ghi công khai</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Khám phá hàng ngàn học phần chất lượng được chia sẻ từ cộng đồng học viên StudyHub.
        </p>
      </div>

      {/* Search Input Bar */}
      <div className="relative bg-card p-3 rounded-2xl border flex items-center gap-2 shadow-sm focus-within:ring-2 focus-within:ring-brand/40 transition-all">
        <Search className="h-5 w-5 text-muted-foreground ml-3 shrink-0" />
        <Input
          placeholder="Nhập tên bộ thẻ, ví dụ: English Vocabulary, Cấu trúc dữ liệu..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="h-11 border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-base"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <Card key={n} className="overflow-hidden animate-pulse rounded-2xl border">
              <CardContent className="p-6 space-y-4">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
                <div className="h-12 bg-muted rounded-xl" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : sets.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center border-dashed rounded-2xl border-2">
          <CardContent className="space-y-4 p-0">
            <div className="h-16 w-16 bg-muted text-muted-foreground flex items-center justify-center rounded-2xl mx-auto shadow-inner">
              <Search className="h-8 w-8 text-muted-foreground/60" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold">Không tìm thấy bộ thẻ ghi nào</h3>
              <p className="text-muted-foreground text-sm max-w-sm mx-auto">
                Hãy thử tìm kiếm với các từ khóa khác hoặc tạo riêng bộ thẻ cho mình.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {sets.map((set) => {
            const setId = set._id || set.id || "";
            return (
              <motion.div
                key={setId}
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="group flex flex-col justify-between cursor-pointer"
                onClick={() => navigate(`/student/flashcards/${setId}`)}
              >
                <Card className="overflow-hidden border border-border/80 hover:border-brand/40 shadow-sm hover:shadow-md transition-all duration-300 rounded-2xl bg-card rounded-b-none h-full flex flex-col justify-between">
                  <CardContent className="p-6 space-y-4 flex-1">
                    {/* Header tags */}
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="rounded-lg px-2.5 py-0.5 font-bold text-[11px] flex items-center gap-1">
                        <BookOpen className="h-3 w-3 text-brand" />
                        {set.total_cards || 0} thuật ngữ
                      </Badge>
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-semibold bg-muted/65 py-0.5 px-2 rounded-lg">
                        <Globe className="h-3.5 w-3.5 text-emerald-500" />
                        Công khai
                      </span>
                    </div>

                    {/* Title & Desc */}
                    <div className="space-y-1.5 break-words">
                      <h3 className="font-extrabold text-lg sm:text-xl group-hover:text-brand transition-colors line-clamp-1">
                        {set.title}
                      </h3>
                      <p className="text-sm text-gray-500 line-clamp-2">
                        {set.description || "Không có mô tả chi tiết..."}
                      </p>
                    </div>

                    {/* Creator Row */}
                    <div className="flex items-center gap-2 pt-2">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={set.owner_id?.avatar} alt={set.owner_id?.full_name} />
                        <AvatarFallback>
                          <User className="h-3.5 w-3.5" />
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-gray-700">
                          {set.owner_id?.full_name || "Học viên"}
                        </span>
                        {set.owner_id?.role === "teacher" && (
                          <Badge variant="info" className="py-0 px-1 text-[9px] rounded font-bold">Giáo viên</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Footer metadata & buttons */}
                <div className="border border-t-0 border-border/80 bg-muted/30 px-6 py-3.5 flex items-center justify-between gap-3 rounded-b-2xl">
                  <div className="flex items-center gap-4 text-xs text-muted-foreground font-semibold">
                    <span className="flex items-center gap-1">
                      <Eye className="h-3.5 w-3.5 text-muted-foreground/80" />
                      {set.total_views || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground/80" />
                      {set.total_learns || 0}
                    </span>
                  </div>
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 font-bold text-brand hover:no-underline flex items-center gap-0.5 text-xs transform group-hover:translate-x-1 transition-transform"
                  >
                    Học tập ngay &rarr;
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
