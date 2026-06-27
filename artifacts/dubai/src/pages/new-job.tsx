import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateJob, getListJobsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Youtube, Upload, Loader2 } from "lucide-react";

export default function NewJob() {
  const [type, setType] = useState<"youtube" | "upload">("youtube");
  const [url, setUrl] = useState("");
  const createJob = useCreateJob();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (type === "youtube" && !url.trim()) {
      toast({ title: "Please enter a YouTube URL", variant: "destructive" });
      return;
    }

    createJob.mutate(
      { data: { type, url: url.trim() || undefined } },
      {
        onSuccess: (data) => {
          qc.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Job created", description: "Transcription started" });
          navigate(`/job/${data.jobId}/transcript`);
        },
        onError: (err: any) => {
          toast({ title: "Failed to create job", description: err?.data?.error ?? "Unknown error", variant: "destructive" });
        },
      }
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">New Job</h1>
        <p className="text-muted-foreground text-sm mt-1">Create a new transcription and voice synthesis job</p>
      </div>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base">Source Audio</CardTitle>
          <CardDescription>Choose where to pull the audio from</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setType("youtube")}
                className={`flex flex-col items-center gap-2 p-4 rounded-lg border text-sm font-medium transition-all ${
                  type === "youtube"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/30 text-muted-foreground hover:border-border hover:text-foreground"
                }`}
              >
                <Youtube size={24} />
                YouTube URL
              </button>
              <button
                type="button"
                onClick={() => setType("upload")}
                className={`flex flex-col items-center gap-2 p-4 rounded-lg border text-sm font-medium transition-all ${
                  type === "upload"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-secondary/30 text-muted-foreground hover:border-border hover:text-foreground"
                }`}
              >
                <Upload size={24} />
                Audio Upload
              </button>
            </div>

            {type === "youtube" && (
              <div className="space-y-2">
                <Label htmlFor="url">YouTube URL</Label>
                <Input
                  id="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="bg-secondary/30 border-border font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground">
                  Paste the full YouTube video URL. The video will be transcribed using Gemini AI.
                </p>
              </div>
            )}

            {type === "upload" && (
              <div className="rounded-lg border border-dashed border-border bg-secondary/20 p-6 text-center">
                <Upload size={28} className="mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Audio file upload creates a job entry. Enter the file URL or path below, or leave blank and add it later.
                </p>
                <div className="mt-3 space-y-2">
                  <Label htmlFor="file-url">File URL (optional)</Label>
                  <Input
                    id="file-url"
                    placeholder="https://example.com/audio.mp3"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="bg-secondary/30 border-border font-mono text-sm"
                  />
                </div>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={createJob.isPending}>
              {createJob.isPending ? (
                <><Loader2 size={15} className="mr-2 animate-spin" /> Creating job...</>
              ) : "Create Job"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
