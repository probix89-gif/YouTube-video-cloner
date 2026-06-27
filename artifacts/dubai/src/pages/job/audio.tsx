import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetJob,
  useGetSettings,
  useGenerateSpeech,
  getGetJobQueryKey,
  getListJobsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileText, Video, Volume2, Download } from "lucide-react";

const GEMINI_VOICES = ["Kore", "Charon", "Fenrir", "Aoede", "Puck", "Leda", "Orus", "Zephyr"];
const OPENAI_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];

export default function JobAudio() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [, navigate] = useLocation();

  const { data: job } = useGetJob(id, { query: { queryKey: getGetJobQueryKey(id) } });
  const { data: settings } = useGetSettings();
  const generateSpeech = useGenerateSpeech();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [provider, setProvider] = useState("gemini");
  const [voice, setVoice] = useState("Kore");
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);
  const [customText, setCustomText] = useState("");

  useEffect(() => {
    if (settings) {
      setProvider(settings.voiceProvider ?? "gemini");
      setVoice(settings.selectedVoice ?? "Kore");
      setSpeed(settings.voiceSpeed ?? 1.0);
      setPitch(settings.voicePitch ?? 0);
    }
  }, [settings]);

  useEffect(() => {
    if (job) {
      setCustomText(job.editedTranscript ?? job.transcript ?? "");
    }
  }, [job?.id]);

  const voices = provider === "openai" ? OPENAI_VOICES : GEMINI_VOICES;

  function handleGenerate() {
    if (!customText.trim()) {
      toast({ title: "No text to synthesize", variant: "destructive" });
      return;
    }
    generateSpeech.mutate(
      { data: { text: customText, provider: provider as any, voiceName: voice, speed, pitch, jobId: id } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetJobQueryKey(id) });
          qc.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Audio generated" });
        },
        onError: (err: any) => {
          toast({ title: "Generation failed", description: err?.data?.error ?? "Error generating audio", variant: "destructive" });
        },
      }
    );
  }

  if (!job) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight truncate">{job.name}</h1>
          <p className="text-xs text-muted-foreground mt-1">Audio Output</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/transcript`)}>
            <FileText size={14} className="mr-1.5" /> Transcript
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/video`)}>
            <Video size={14} className="mr-1.5" /> Video
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {job.audioUrl ? (
            <Card className="border-border bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Volume2 size={15} className="text-primary" /> Generated Audio
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <audio controls className="w-full" src={job.audioUrl} key={job.audioUrl}>
                  Your browser does not support the audio element.
                </audio>
                <a
                  href={job.audioUrl}
                  download
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Download size={13} /> Download WAV
                </a>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed border-border bg-card/50">
              <CardContent className="py-12 text-center text-muted-foreground text-sm">
                <Volume2 size={28} className="mx-auto mb-3 opacity-40" />
                No audio generated yet. Configure voice settings and click Generate.
              </CardContent>
            </Card>
          )}

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Text to Synthesize</Label>
            <Textarea
              className="min-h-[200px] bg-secondary/30 border-border font-mono text-sm resize-none"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Text will auto-fill from transcript..."
            />
          </div>

          <Button
            className="w-full"
            onClick={handleGenerate}
            disabled={generateSpeech.isPending || !customText.trim()}
          >
            {generateSpeech.isPending ? (
              <><Loader2 size={15} className="mr-2 animate-spin" /> Generating Audio...</>
            ) : (
              <><Volume2 size={15} className="mr-2" /> Generate Audio</>
            )}
          </Button>
        </div>

        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground uppercase tracking-wider">Voice Settings</Label>
          <Card className="border-border bg-card">
            <CardContent className="p-4 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs">Provider</Label>
                <Select value={provider} onValueChange={(v) => { setProvider(v); setVoice(v === "openai" ? "alloy" : "Kore"); }}>
                  <SelectTrigger className="bg-secondary/30 border-border text-sm h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gemini">Gemini TTS</SelectItem>
                    <SelectItem value="openai">OpenAI TTS</SelectItem>
                    <SelectItem value="elevenlabs">ElevenLabs</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Voice</Label>
                <Select value={voice} onValueChange={setVoice}>
                  <SelectTrigger className="bg-secondary/30 border-border text-sm h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {voices.map((v) => (
                      <SelectItem key={v} value={v}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Speed</Label>
                  <span className="text-xs text-muted-foreground font-mono">{speed.toFixed(1)}x</span>
                </div>
                <Slider min={0.5} max={2.0} step={0.1} value={[speed]} onValueChange={([v]) => setSpeed(v)} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Pitch</Label>
                  <span className="text-xs text-muted-foreground font-mono">{pitch > 0 ? "+" : ""}{pitch}</span>
                </div>
                <Slider min={-10} max={10} step={1} value={[pitch]} onValueChange={([v]) => setPitch(v)} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
