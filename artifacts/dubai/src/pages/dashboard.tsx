import { useListJobs, useGetStats, useDeleteJob, useCancelJob, getListJobsQueryKey, getGetStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Trash2, XCircle, FileText, Mic, Video, Clock, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

function statusColor(status: string) {
  switch (status) {
    case "completed": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
    case "failed": return "bg-red-500/20 text-red-400 border-red-500/30";
    case "cancelled": return "bg-zinc-500/20 text-zinc-400 border-zinc-500/30";
    case "processing":
    case "transcribing": return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    default: return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
  }
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case "completed": return <CheckCircle size={14} className="text-emerald-400" />;
    case "failed": return <AlertCircle size={14} className="text-red-400" />;
    case "processing":
    case "transcribing": return <Loader2 size={14} className="text-blue-400 animate-spin" />;
    default: return <Clock size={14} className="text-yellow-400" />;
  }
}

export default function Dashboard() {
  const { data: jobs = [], isLoading } = useListJobs();
  const { data: stats } = useGetStats();
  const deleteJob = useDeleteJob();
  const cancelJob = useCancelJob();
  const qc = useQueryClient();
  const { toast } = useToast();

  function handleDelete(id: string, e: React.MouseEvent) {
    e.preventDefault();
    deleteJob.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListJobsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        toast({ title: "Job deleted" });
      },
    });
  }

  function handleCancel(id: string, e: React.MouseEvent) {
    e.preventDefault();
    cancelJob.mutate({ id }, {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListJobsQueryKey() });
        toast({ title: "Job cancelled" });
      },
    });
  }

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your voice synthesis jobs</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-foreground">{stats?.jobsCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Jobs</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-emerald-400">{stats?.completedCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Completed</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-red-400">{stats?.failedCount ?? 0}</div>
            <div className="text-xs text-muted-foreground mt-1">Failed</div>
          </CardContent>
        </Card>
        <Card className="border-border bg-card">
          <CardContent className="p-4">
            <div className="text-3xl font-bold text-blue-400">{stats?.totalAudioSeconds ?? 0}s</div>
            <div className="text-xs text-muted-foreground mt-1">Audio Generated</div>
          </CardContent>
        </Card>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Jobs</h2>
          <Link href="/new">
            <Button size="sm" variant="outline" className="text-xs">New Job</Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="animate-spin mr-2" size={18} /> Loading jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-border rounded-lg">
            <Mic size={32} className="text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-sm">No jobs yet.</p>
            <Link href="/new" className="mt-3">
              <Button size="sm">Create your first job</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {jobs.map((job) => (
              <div key={job.id} className="border border-border rounded-lg bg-card hover:border-primary/30 transition-colors group">
                <div className="flex items-center gap-4 p-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusIcon status={job.status} />
                      <span className="font-medium text-sm truncate">{job.name}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${statusColor(job.status)}`}>
                        {job.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="uppercase font-mono">{job.type}</span>
                      {job.url && <span className="truncate max-w-[200px]">{job.url}</span>}
                      <span>{new Date(job.createdAt).toLocaleDateString()}</span>
                    </div>
                    {["processing", "transcribing"].includes(job.status) && (
                      <div className="mt-2 w-full bg-secondary rounded-full h-1">
                        <div
                          className="bg-primary h-1 rounded-full transition-all"
                          style={{ width: `${job.progress}%` }}
                        />
                      </div>
                    )}
                    {job.error && (
                      <p className="text-xs text-red-400 mt-1">{job.error}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {job.transcript && (
                      <Link href={`/job/${job.id}/transcript`}>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground">
                          <FileText size={13} className="mr-1" /> Transcript
                        </Button>
                      </Link>
                    )}
                    {job.audioUrl && (
                      <Link href={`/job/${job.id}/audio`}>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground">
                          <Mic size={13} className="mr-1" /> Audio
                        </Button>
                      </Link>
                    )}
                    {job.scenes && (
                      <Link href={`/job/${job.id}/video`}>
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground">
                          <Video size={13} className="mr-1" /> Video
                        </Button>
                      </Link>
                    )}
                    {["queued", "processing", "transcribing"].includes(job.status) && (
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 px-2 text-xs text-yellow-400 hover:text-yellow-300"
                        onClick={(e) => handleCancel(job.id, e)}
                      >
                        <XCircle size={13} />
                      </Button>
                    )}
                    <Button
                      size="sm" variant="ghost"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-red-400"
                      onClick={(e) => handleDelete(job.id, e)}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
