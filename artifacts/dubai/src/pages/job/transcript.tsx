import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetJob,
  useEditJobTranscript,
  useProcessTranscript,
  getGetJobQueryKey,
  getListJobsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, Wand2, Mic, Video } from "lucide-react";

export default function JobTranscript() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [, navigate] = useLocation();

  const { data: job, isLoading } = useGetJob(id, {
    query: {
      queryKey: getGetJobQueryKey(id),
      refetchInterval: (q) => {
        const s = q.state.data?.status;
        return s === "queued" || s === "processing" || s === "transcribing" ? 3000 : false;
      },
    },
  });

  const editTranscript = useEditJobTranscript();
  const processTranscript = useProcessTranscript();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [text, setText] = useState("");
  const [action, setAction] = useState("summarize");
  const [customPrompt, setCustomPrompt] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("Spanish");
  const [aiResult, setAiResult] = useState("");

  useEffect(() => {
    if (job) {
      setText(job.editedTranscript ?? job.transcript ?? "");
    }
  }, [job?.id]);

  function handleSave() {
    editTranscript.mutate(
      { id, data: { editedTranscript: text } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetJobQueryKey(id) });
          qc.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Transcript saved" });
        },
      }
    );
  }

  function handleAIProcess() {
    if (!text.trim()) {
      toast({ title: "No text to process", variant: "destructive" });
      return;
    }
    processTranscript.mutate(
      {
        data: {
          action: action as any,
          text,
          customPrompt: action === "custom" ? customPrompt : undefined,
          targetLanguage: action === "translate" ? targetLanguage : undefined,
        },
      },
      {
        onSuccess: (data) => {
          setAiResult(data.result);
          toast({ title: "AI processing complete" });
        },
        onError: () => {
          toast({ title: "AI processing failed", variant: "destructive" });
        },
      }
    );
  }

  function applyAiResult() {
    setText(aiResult);
    setAiResult("");
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) {
    return <div className="p-6 text-muted-foreground">Job not found.</div>;
  }

  return (
    <div className="p-6 space-y-4 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight truncate">{job.name}</h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs text-muted-foreground font-mono uppercase">{job.status}</span>
            {(job.status === "processing" || job.status === "transcribing") && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Loader2 size={12} className="animate-spin" /> Transcribing...
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/audio`)}>
            <Mic size={14} className="mr-1.5" /> Audio
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/video`)}>
            <Video size={14} className="mr-1.5" /> Video
          </Button>
        </div>
      </div>

      {job.status === "failed" && job.error && (
        <div className="rounded-md bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-400">
          {job.error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Transcript</Label>
            <Button size="sm" variant="outline" onClick={handleSave} disabled={editTranscript.isPending}>
              {editTranscript.isPending ? <Loader2 size={13} className="animate-spin" /> : <><Save size={13} className="mr-1.5" /> Save</>}
            </Button>
          </div>
          <Textarea
            className="min-h-[320px] bg-secondary/30 border-border font-mono text-sm resize-none"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Transcript will appear here once transcription is complete..."
          />
          <p className="text-xs text-muted-foreground">{text.split(/\s+/).filter(Boolean).length} words</p>
        </div>

        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">AI Copilot</Label>
          <Card className="border-border bg-card">
            <CardContent className="p-4 space-y-3">
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger className="bg-secondary/30 border-border text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="summarize">Summarize</SelectItem>
                  <SelectItem value="translate">Translate</SelectItem>
                  <SelectItem value="rewrite">Rewrite</SelectItem>
                  <SelectItem value="correct">Correct Grammar</SelectItem>
                  <SelectItem value="custom">Custom Prompt</SelectItem>
                </SelectContent>
              </Select>

              {action === "translate" && (
                <Input
                  placeholder="Target language (e.g. Spanish)"
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="bg-secondary/30 border-border text-sm"
                />
              )}
              {action === "custom" && (
                <Textarea
                  placeholder="Describe what you want AI to do..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="bg-secondary/30 border-border text-sm min-h-[80px] resize-none"
                />
              )}

              <Button
                className="w-full"
                size="sm"
                onClick={handleAIProcess}
                disabled={processTranscript.isPending || !text.trim()}
              >
                {processTranscript.isPending ? (
                  <><Loader2 size={13} className="mr-1.5 animate-spin" /> Processing...</>
                ) : (
                  <><Wand2 size={13} className="mr-1.5" /> Run AI</>
                )}
              </Button>
            </CardContent>
          </Card>

          {aiResult && (
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-xs text-emerald-400">AI Result</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                <p className="text-xs leading-relaxed text-foreground/90 whitespace-pre-wrap">{aiResult}</p>
                <Button size="sm" variant="outline" className="w-full text-xs" onClick={applyAiResult}>
                  Apply to Transcript
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
