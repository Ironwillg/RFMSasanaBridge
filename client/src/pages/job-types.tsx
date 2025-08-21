import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertJobTypeSchema, type JobType, type InsertJobType } from "@shared/schema";
import { Plus, Edit, Trash2, Wrench, Zap } from "lucide-react";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const formSchema = insertJobTypeSchema.extend({
  prewalkDaysInAdvance: z.number().min(1).max(30),
  prewalkEstimatedDuration: z.number().min(15).max(480),
  defaultDueDateOffset: z.number().min(0).max(14),
});

type FormData = z.infer<typeof formSchema>;

export default function JobTypes() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingJobType, setEditingJobType] = useState<JobType | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: jobTypes, isLoading } = useQuery({
    queryKey: ['/api/job-types'],
    queryFn: async () => {
      const response = await fetch('/api/job-types');
      if (!response.ok) throw new Error('Failed to fetch job types');
      return response.json() as Promise<JobType[]>;
    },
  });

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      defaultDueDateOffset: 2,
      requiresPrewalk: true,
      prewalkDaysInAdvance: 7,
      prewalkTaskTemplate: "Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "",
      prewalkEstimatedDuration: 30,
      isActive: true,
    },
  });

  const createJobTypeMutation = useMutation({
    mutationFn: async (data: InsertJobType) => {
      const response = await fetch('/api/job-types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to create job type');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-types'] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Success", description: "Job type created successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create job type",
        variant: "destructive" 
      });
    },
  });

  const updateJobTypeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertJobType> }) => {
      const response = await fetch(`/api/job-types/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update job type');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-types'] });
      setIsDialogOpen(false);
      setEditingJobType(null);
      form.reset();
      toast({ title: "Success", description: "Job type updated successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update job type",
        variant: "destructive" 
      });
    },
  });

  const deleteJobTypeMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/job-types/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete job type');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-types'] });
      toast({ title: "Success", description: "Job type deleted successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete job type",
        variant: "destructive" 
      });
    },
  });

  const onSubmit = (data: FormData) => {
    if (editingJobType) {
      updateJobTypeMutation.mutate({ id: editingJobType.id, data });
    } else {
      createJobTypeMutation.mutate(data);
    }
  };

  const handleEdit = (jobType: JobType) => {
    setEditingJobType(jobType);
    form.reset({
      code: jobType.code || "",
      name: jobType.name || "",
      description: jobType.description || "",
      defaultDueDateOffset: jobType.defaultDueDateOffset ?? 2,
      requiresPrewalk: jobType.requiresPrewalk ?? true,
      prewalkDaysInAdvance: jobType.prewalkDaysInAdvance ?? 7,
      prewalkTaskTemplate: jobType.prewalkTaskTemplate ?? "Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}",
      prewalkDescription: jobType.prewalkDescription ?? "",
      prewalkEstimatedDuration: jobType.prewalkEstimatedDuration ?? 30,
      isActive: jobType.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this job type?")) {
      deleteJobTypeMutation.mutate(id);
    }
  };

  const handleNewJobType = () => {
    setEditingJobType(null);
    form.reset();
    setIsDialogOpen(true);
  };

  if (isLoading) {
    return <div className="p-6">Loading job types...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Job Types</h1>
          <p className="text-gray-600 mt-1">
            Configure job types and pre-walk assignment settings
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleNewJobType}>
              <Plus size={16} className="mr-2" />
              Add Job Type
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingJobType ? "Edit Job Type" : "Add New Job Type"}
              </DialogTitle>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code *</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={1} placeholder="L, V, W, etc." />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name *</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="LVP/Laminate" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea {...field} value={field.value || ""} placeholder="Additional details about this job type" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="defaultDueDateOffset"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Date Offset (days)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            {...field} 
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel>Active</FormLabel>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value ?? true}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-4 border-t pt-4">
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Wrench className="h-5 w-5 text-blue-600" />
                      <h3 className="font-medium text-blue-900">Pre-walk Configuration</h3>
                    </div>
                    <p className="text-sm text-blue-700 mt-1">
                      Pre-walk task settings are now managed in the centralized Asana Sync Management page.
                    </p>
                    <Link href="/asana-sync">
                      <Button variant="outline" size="sm" className="mt-2">
                        <Zap className="h-4 w-4 mr-2" />
                        Configure Pre-walk Tasks
                      </Button>
                    </Link>
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-4">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createJobTypeMutation.isPending || updateJobTypeMutation.isPending}
                  >
                    {editingJobType ? "Update" : "Create"} Job Type
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-white rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Due Offset</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobTypes?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                  No job types found. Create your first job type to get started.
                </TableCell>
              </TableRow>
            ) : (
              jobTypes?.map((jobType) => (
                <TableRow key={jobType.id}>
                  <TableCell className="font-mono font-semibold">{jobType.code}</TableCell>
                  <TableCell className="font-medium">{jobType.name}</TableCell>
                  <TableCell className="max-w-xs truncate">{jobType.description}</TableCell>
                  <TableCell>{jobType.defaultDueDateOffset} days</TableCell>
                  <TableCell>
                    {jobType.isActive ? (
                      <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs">
                        Inactive
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(jobType)}
                      >
                        <Edit size={16} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(jobType.id)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}