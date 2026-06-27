import { useParams, useLocation } from "wouter";
import {
  useGetJob,
  useGenerateScenes,
  useGenerateSceneImage,
  getGetJobQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileText, Mic, Film, Image, AlertCircle, CheckCircle } from "lucide-react";

export default function JobVideo() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [, navigate] = useLocation();

  const { data: job, isLoading } = useGetJob(id, { query: { queryKey: getGetJobQueryKey(id) } });
  const generateScenes = useGenerateScenes();
  const generateSceneImage = useGenerateSceneImage();
  const qc = useQueryClient();
  const { toast } = useToast();

  const scenes = (job?.scenes as any[]) ?? [];

  function handleGenerateScenes() {
    generateScenes.mutate(
      { id },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetJobQueryKey(id) });
          toast({ title: "Scenes generated" });
        },
        onError: (err: any) => {
          toast({ title: "Failed to generate scenes", description: err?.data?.error ?? "Error", variant: "destructive" });
        },
      }
    );
  }

  function handleGenerateImage(sceneId: string) {
    generateSceneImage.mutate(
      { id, sceneId },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetJobQueryKey(id) });
          toast({ title: "Image generated" });
        },
        onError: () => {
          toast({ title: "Image generation failed", variant: "destructive" });
        },
      }
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!job) return <div className="p-6 text-muted-foreground">Job not found.</div>;

  return (
    <div className="p-6 space-y-4 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight truncate">{job.name}</h1>
          <p className="text-xs text-muted-foreground mt-1">Video Generator</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/transcript`)}>
            <FileText size={14} className="mr-1.5" /> Transcript
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate(`/job/${id}/audio`)}>
            <Mic size={14} className="mr-1.5" /> Audio
          </Button>
        </div>
      </div>

      {scenes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 border border-dashed border-border rounded-lg">
          <Film size={36} className="text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground mb-4 text-center max-w-xs">
            Generate scenes from the job transcript. Each scene gets its own image and audio.
          </p>
          {!job.transcript && !job.editedTranscript && (
            <p className="text-xs text-yellow-400 mb-3">No transcript available. Complete transcription first.</p>
          )}
          <Button
            onClick={handleGenerateScenes}
            disabled={generateScenes.isPending || (!job.transcript && !job.editedTranscript)}
          >
            {generateScenes.isPending ? (
              <><Loader2 size={14} className="mr-2 animate-spin" /> Generating Scenes...</>
            ) : (
              <><Film size={14} className="mr-2" /> Generate Scenes</>
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{scenes.length} scenes</p>
            <Button
              size="sm"
              variant="outline"
              onClick={handleGenerateScenes}
              disabled={generateScenes.isPending}
            >
              {generateScenes.isPending ? <Loader2 size={13} className="animate-spin" /> : "Regenerate Scenes"}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scenes.map((scene: any, i: number) => (
              <Card key={scene.id} className="border-border bg-card overflow-hidden">
                <div className="relative">
                  {scene.imageUrl ? (
                    <img src={scene.imageUrl} alt={`Scene ${i + 1}`} className="w-full h-40 object-cover" />
                  ) : (
                    <div className="w-full h-40 bg-secondary/40 flex items-center justify-center">
                      {scene.status === "generating_image" ? (
                        <Loader2 className="animate-spin text-muted-foreground" size={24} />
                      ) : scene.status === "error" ? (
                        <AlertCircle size={24} className="text-red-400" />
                      ) : (
                        <Image size={24} className="text-muted-foreground" />
                      )}
                    </div>
                  )}
                  <div className="absolute top-2 left-2">
                    <span className="text-xs font-mono bg-background/80 backdrop-blur-sm px-2 py-0.5 rounded">
                      Scene {i + 1}
                    </span>
                  </div>
                  <div className="absolute top-2 right-2">
                    {scene.status === "completed" && <CheckCircle size={14} className="text-emerald-400" />}
                    {scene.status === "error" && <AlertCircle size={14} className="text-red-400" />}
                  </div>
                </div>

                <CardContent className="p-3 space-y-3">
                  <p className="text-xs leading-relaxed text-foreground/80 line-clamp-3">{scene.text}</p>
                  <p className="text-xs text-muted-foreground italic line-clamp-2">{scene.imagePrompt}</p>

                  <div className="flex gap-2">
                    {!scene.imageUrl && scene.status !== "generating_image" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs flex-1"
                        onClick={() => handleGenerateImage(scene.id)}
                        disabled={generateSceneImage.isPending}
                      >
                        <Image size={12} className="mr-1" /> Gen Image
                      </Button>
                    )}
                    {scene.status === "generating_image" && (
                      <Button size="sm" variant="outline" className="text-xs flex-1" disabled>
                        <Loader2 size={12} className="mr-1 animate-spin" /> Generating...
                      </Button>
                    )}
                    {scene.imageUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs"
                        onClick={() => handleGenerateImage(scene.id)}
                        disabled={generateSceneImage.isPending}
                      >
                        <Image size={12} /> Regen
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
