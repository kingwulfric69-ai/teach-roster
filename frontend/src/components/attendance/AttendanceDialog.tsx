import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { invalidateRoster } from "@/lib/queries";
import type { Attendance, AttendanceIn, Session } from "@/lib/types";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function AttendanceDialog({ session, onClose }: { session: Session | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");

  const mutation = useMutation({
    mutationFn: (body: AttendanceIn) => apiPost<Attendance>(`/sessions/${session?.id}/attendance`, body),
    onSuccess: () => {
      toast.success("Attendance recorded — thanks for the feedback");
      invalidateRoster(qc);
      close();
    },
    onError: (e) => toast.error(errorMessage(e, "Could not record attendance")),
  });

  function close() {
    setRating(0);
    setHover(0);
    setComment("");
    onClose();
  }

  const shown = hover || rating;
  return (
    <Dialog open={!!session} onOpenChange={(o: boolean) => !o && close()}>
      <DialogContent className="sm:max-w-md" data-testid="attendance-feedback-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">Mark attendance</DialogTitle>
          <DialogDescription>
            {session && (
              <>
                <span className="font-semibold text-slate-800">{session.title}</span>
                <br />
                {fmt(session.date, "EEEE d MMMM")} · <span className="font-mono">{session.start}–{session.end}</span> ·{" "}
                {session.room}
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div>
            <Label className="mb-2 block">How useful was this session? <span className="text-rose-600">*</span></Label>
            <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} out of 5`}
                  data-testid={`feedback-rating-star-${n}`}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setRating(n)}
                  className="grid size-11 place-items-center rounded-lg transition-transform duration-150 hover:scale-110 active:scale-95"
                >
                  <Star
                    className={cn(
                      "size-8 transition-colors duration-150",
                      n <= shown ? "fill-amber-400 text-amber-400" : "text-slate-300",
                    )}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-medium text-slate-600" data-testid="feedback-rating-label">
                {shown ? `${shown}/5 · ${RATING_LABELS[shown]}` : "Select a rating"}
              </span>
            </div>
          </div>
          <div>
            <Label htmlFor="fb-comment" className="mb-2 block">Comments (optional)</Label>
            <Textarea
              id="fb-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What worked well? What could be improved?"
              maxLength={1000}
              rows={4}
              data-testid="feedback-comment-input"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} data-testid="feedback-cancel-button">Cancel</Button>
          <Button
            disabled={!rating || mutation.isPending}
            onClick={() => mutation.mutate({ rating, comment: comment.trim() || null })}
            data-testid="feedback-submit-button"
            className="bg-[#0284C7] hover:bg-[#0369A1]"
          >
            {mutation.isPending ? "Saving…" : "Submit & mark attended"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
