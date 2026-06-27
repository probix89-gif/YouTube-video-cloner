import { useState, useEffect } from "react";
import { useGetSettings, useSaveSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save } from "lucide-react";

const GEMINI_VOICES = ["Kore", "Charon", "Fenrir", "Aoede", "Puck", "Leda", "Orus", "Zephyr"];
const OPENAI_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"];

export default function SettingsPage() {
  const { data: settings, isLoading } = useGetSettings();
  const saveSettings = useSaveSettings();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [form, setForm] = useState({
    openaiKey: "",
    geminiKey: "",
    elevenlabsKey: "",
    voiceProvider: "gemini",
    selectedVoice: "Kore",
    voiceSpeed: 1.0,
    voicePitch: 0,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        openaiKey: settings.openaiKey ?? "",
        geminiKey: settings.geminiKey ?? "",
        elevenlabsKey: settings.elevenlabsKey ?? "",
        voiceProvider: settings.voiceProvider ?? "gemini",
        selectedVoice: settings.selectedVoice ?? "Kore",
        voiceSpeed: settings.voiceSpeed ?? 1.0,
        voicePitch: settings.voicePitch ?? 0,
      });
    }
  }, [settings]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveSettings.mutate(
      { data: { ...form, voiceProvider: form.voiceProvider as "gemini" | "openai" | "elevenlabs" } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
          toast({ title: "Settings saved" });
        },
        onError: () => {
          toast({ title: "Failed to save settings", variant: "destructive" });
        },
      }
    );
  }

  const voices = form.voiceProvider === "openai" ? OPENAI_VOICES : GEMINI_VOICES;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Configure API keys and voice defaults</p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">API Keys</CardTitle>
            <CardDescription>Keys are stored securely server-side</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="geminiKey">Gemini API Key</Label>
              <Input
                id="geminiKey"
                type="password"
                placeholder="AIza..."
                value={form.geminiKey}
                onChange={(e) => setForm((f) => ({ ...f, geminiKey: e.target.value }))}
                className="bg-secondary/30 border-border font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="openaiKey">OpenAI API Key</Label>
              <Input
                id="openaiKey"
                type="password"
                placeholder="sk-..."
                value={form.openaiKey}
                onChange={(e) => setForm((f) => ({ ...f, openaiKey: e.target.value }))}
                className="bg-secondary/30 border-border font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="elevenlabsKey">ElevenLabs API Key</Label>
              <Input
                id="elevenlabsKey"
                type="password"
                placeholder="..."
                value={form.elevenlabsKey}
                onChange={(e) => setForm((f) => ({ ...f, elevenlabsKey: e.target.value }))}
                className="bg-secondary/30 border-border font-mono text-sm"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">Voice Defaults</CardTitle>
            <CardDescription>Default settings for TTS generation</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Voice Provider</Label>
              <Select
                value={form.voiceProvider}
                onValueChange={(v) => setForm((f) => ({ ...f, voiceProvider: v, selectedVoice: v === "openai" ? "alloy" : "Kore" }))}
              >
                <SelectTrigger className="bg-secondary/30 border-border">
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
              <Label>Default Voice</Label>
              <Select
                value={form.selectedVoice}
                onValueChange={(v) => setForm((f) => ({ ...f, selectedVoice: v }))}
              >
                <SelectTrigger className="bg-secondary/30 border-border">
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
                <Label>Speed</Label>
                <span className="text-xs text-muted-foreground font-mono">{form.voiceSpeed.toFixed(1)}x</span>
              </div>
              <Slider
                min={0.5} max={2.0} step={0.1}
                value={[form.voiceSpeed]}
                onValueChange={([v]) => setForm((f) => ({ ...f, voiceSpeed: v }))}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Pitch</Label>
                <span className="text-xs text-muted-foreground font-mono">{form.voicePitch > 0 ? "+" : ""}{form.voicePitch}</span>
              </div>
              <Slider
                min={-10} max={10} step={1}
                value={[form.voicePitch]}
                onValueChange={([v]) => setForm((f) => ({ ...f, voicePitch: v }))}
              />
            </div>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full" disabled={saveSettings.isPending}>
          {saveSettings.isPending ? (
            <><Loader2 size={15} className="mr-2 animate-spin" /> Saving...</>
          ) : (
            <><Save size={15} className="mr-2" /> Save Settings</>
          )}
        </Button>
      </form>
    </div>
  );
}
