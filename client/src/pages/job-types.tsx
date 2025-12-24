import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { 
  insertJobTypeSchema, 
  insertJobTypeCategorySchema,
  type JobType, 
  type InsertJobType,
  type JobTypeCategory,
  type InsertJobTypeCategory 
} from "@shared/schema";
import { Plus, Edit, Trash2, Layers, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const categoryFormSchema = insertJobTypeCategorySchema.extend({
  prewalkDaysInAdvance: z.number().min(1).max(30),
  prewalkEstimatedDuration: z.number().min(15).max(480),
  subfloorPrewalkDaysInAdvance: z.number().min(1).max(30),
  subfloorPrewalkEstimatedDuration: z.number().min(10).max(240),
  postwalkDaysAfter: z.number().min(0).max(30),
  postwalkEstimatedDuration: z.number().min(10).max(240),
});

const jobTypeFormSchema = insertJobTypeSchema.pick({
  code: true,
  name: true,
  description: true,
  categoryId: true,
  isActive: true,
});

type CategoryFormData = z.infer<typeof categoryFormSchema>;
type JobTypeFormData = z.infer<typeof jobTypeFormSchema>;

export default function JobTypes() {
  const [activeTab, setActiveTab] = useState("categories");
  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isJobTypeDialogOpen, setIsJobTypeDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<JobTypeCategory | null>(null);
  const [editingJobType, setEditingJobType] = useState<JobType | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['/api/job-type-categories'],
    queryFn: async () => {
      const response = await fetch('/api/job-type-categories');
      if (!response.ok) throw new Error('Failed to fetch categories');
      return response.json() as Promise<JobTypeCategory[]>;
    },
  });

  const { data: jobTypes, isLoading: jobTypesLoading } = useQuery({
    queryKey: ['/api/job-types'],
    queryFn: async () => {
      const response = await fetch('/api/job-types');
      if (!response.ok) throw new Error('Failed to fetch job types');
      return response.json() as Promise<JobType[]>;
    },
  });

  const categoryForm = useForm<CategoryFormData>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      code: "",
      description: "",
      requiresPrewalk: true,
      prewalkDaysInAdvance: 1,
      prewalkTaskTemplate: "Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}",
      prewalkCombinedTaskTemplate: "Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}",
      prewalkDescription: "",
      prewalkEstimatedDuration: 30,
      requiresSubfloorPrewalk: false,
      subfloorPrewalkDaysInAdvance: 10,
      subfloorPrewalkTaskTemplate: "Subfloor Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}",
      subfloorPrewalkCombinedTaskTemplate: "Subfloor Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}",
      subfloorPrewalkDescription: "",
      subfloorPrewalkEstimatedDuration: 30,
      requiresPostwalk: false,
      postwalkDaysAfter: 10,
      postwalkTaskTemplate: "Final Inspection {jobTypes} at {subdivision} - Lot {lotNumber}",
      postwalkCombinedTaskTemplate: "Final Inspection {jobTypes} at {subdivision} - Lot {lotNumber}",
      postwalkDescription: "",
      postwalkEstimatedDuration: 20,
      isActive: true,
    },
  });

  const jobTypeForm = useForm<JobTypeFormData>({
    resolver: zodResolver(jobTypeFormSchema),
    defaultValues: {
      code: "",
      name: "",
      description: "",
      categoryId: null,
      isActive: true,
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: InsertJobTypeCategory) => {
      const response = await fetch('/api/job-type-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to create category');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-type-categories'] });
      setIsCategoryDialogOpen(false);
      categoryForm.reset();
      toast({ title: "Success", description: "Category created successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create category",
        variant: "destructive" 
      });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertJobTypeCategory> }) => {
      const response = await fetch(`/api/job-type-categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update category');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-type-categories'] });
      setIsCategoryDialogOpen(false);
      setEditingCategory(null);
      categoryForm.reset();
      toast({ title: "Success", description: "Category updated successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update category",
        variant: "destructive" 
      });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/job-type-categories/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete category');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/job-type-categories'] });
      toast({ title: "Success", description: "Category deleted successfully" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete category",
        variant: "destructive" 
      });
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
      setIsJobTypeDialogOpen(false);
      jobTypeForm.reset();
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
      setIsJobTypeDialogOpen(false);
      setEditingJobType(null);
      jobTypeForm.reset();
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

  const onCategorySubmit = (data: CategoryFormData) => {
    if (editingCategory) {
      updateCategoryMutation.mutate({ id: editingCategory.id, data });
    } else {
      createCategoryMutation.mutate(data);
    }
  };

  const onJobTypeSubmit = (data: JobTypeFormData) => {
    if (editingJobType) {
      updateJobTypeMutation.mutate({ id: editingJobType.id, data });
    } else {
      createJobTypeMutation.mutate(data as InsertJobType);
    }
  };

  const handleEditCategory = (category: JobTypeCategory) => {
    setEditingCategory(category);
    categoryForm.reset({
      name: category.name || "",
      code: category.code || "",
      description: category.description || "",
      requiresPrewalk: category.requiresPrewalk ?? true,
      prewalkDaysInAdvance: category.prewalkDaysInAdvance ?? 1,
      prewalkTaskTemplate: category.prewalkTaskTemplate ?? "",
      prewalkCombinedTaskTemplate: category.prewalkCombinedTaskTemplate ?? "",
      prewalkDescription: category.prewalkDescription ?? "",
      prewalkEstimatedDuration: category.prewalkEstimatedDuration ?? 30,
      requiresSubfloorPrewalk: category.requiresSubfloorPrewalk ?? false,
      subfloorPrewalkDaysInAdvance: category.subfloorPrewalkDaysInAdvance ?? 10,
      subfloorPrewalkTaskTemplate: category.subfloorPrewalkTaskTemplate ?? "",
      subfloorPrewalkCombinedTaskTemplate: category.subfloorPrewalkCombinedTaskTemplate ?? "",
      subfloorPrewalkDescription: category.subfloorPrewalkDescription ?? "",
      subfloorPrewalkEstimatedDuration: category.subfloorPrewalkEstimatedDuration ?? 30,
      requiresPostwalk: category.requiresPostwalk ?? false,
      postwalkDaysAfter: category.postwalkDaysAfter ?? 10,
      postwalkTaskTemplate: category.postwalkTaskTemplate ?? "",
      postwalkCombinedTaskTemplate: category.postwalkCombinedTaskTemplate ?? "",
      postwalkDescription: category.postwalkDescription ?? "",
      postwalkEstimatedDuration: category.postwalkEstimatedDuration ?? 20,
      isActive: category.isActive ?? true,
    });
    setIsCategoryDialogOpen(true);
  };

  const handleEditJobType = (jobType: JobType) => {
    setEditingJobType(jobType);
    jobTypeForm.reset({
      code: jobType.code || "",
      name: jobType.name || "",
      description: jobType.description || "",
      categoryId: jobType.categoryId || null,
      isActive: jobType.isActive ?? true,
    });
    setIsJobTypeDialogOpen(true);
  };

  const handleDeleteCategory = (id: string) => {
    if (confirm("Are you sure you want to delete this category? Job types in this category will become uncategorized.")) {
      deleteCategoryMutation.mutate(id);
    }
  };

  const handleDeleteJobType = (id: string) => {
    if (confirm("Are you sure you want to delete this job type?")) {
      deleteJobTypeMutation.mutate(id);
    }
  };

  const handleNewCategory = () => {
    setEditingCategory(null);
    categoryForm.reset();
    setIsCategoryDialogOpen(true);
  };

  const handleNewJobType = () => {
    setEditingJobType(null);
    jobTypeForm.reset();
    setIsJobTypeDialogOpen(true);
  };

  const getCategoryName = (categoryId: string | null) => {
    if (!categoryId) return "Uncategorized";
    const category = categories?.find(c => c.id === categoryId);
    return category?.name || "Unknown";
  };

  if (categoriesLoading || jobTypesLoading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Job Type Configuration</h1>
        <p className="text-gray-600 mt-1">
          Manage job type categories and assign walk settings. Categories group similar job types and define shared task templates.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="categories" className="flex items-center gap-2">
            <Layers size={16} />
            Categories
          </TabsTrigger>
          <TabsTrigger value="job-types" className="flex items-center gap-2">
            <Tag size={16} />
            Job Types
          </TabsTrigger>
        </TabsList>

        <TabsContent value="categories" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">
              Categories define shared walk settings for groups of job types. Jobs in the same category at the same address/date will be combined into a single task.
            </p>
            <Dialog open={isCategoryDialogOpen} onOpenChange={setIsCategoryDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleNewCategory} data-testid="button-add-category">
                  <Plus size={16} className="mr-2" />
                  Add Category
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingCategory ? "Edit Category" : "Add New Category"}
                  </DialogTitle>
                </DialogHeader>
                
                <Form {...categoryForm}>
                  <form onSubmit={categoryForm.handleSubmit(onCategorySubmit)} className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={categoryForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name *</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Hard Surface" data-testid="input-category-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={categoryForm.control}
                        name="code"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Code *</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="hard_surface" data-testid="input-category-code" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={categoryForm.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl>
                            <Textarea {...field} value={field.value || ""} placeholder="LVP, Tile, Wood, Sheet Vinyl" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={categoryForm.control}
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

                    <div className="space-y-4 border-t pt-4">
                      <h3 className="text-lg font-medium">Pre-walk Configuration</h3>
                      <p className="text-sm text-gray-500">
                        Template variables: {"{jobTypes}"}, {"{subdivision}"}, {"{subdivisionCode}"}, {"{lotNumber}"}, {"{orderNumber}"}, {"{address}"}, {"{town}"}, {"{installDate}"}
                      </p>

                      <FormField
                        control={categoryForm.control}
                        name="requiresPrewalk"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                            <div className="space-y-0.5">
                              <FormLabel>Requires Pre-walk</FormLabel>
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

                      {categoryForm.watch("requiresPrewalk") && (
                        <>
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={categoryForm.control}
                              name="prewalkDaysInAdvance"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Days Before Install</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={categoryForm.control}
                              name="prewalkEstimatedDuration"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Duration (minutes)</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 30)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <FormField
                            control={categoryForm.control}
                            name="prewalkTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Single Task Template</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="prewalkCombinedTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Combined Task Template (when multiple job types)</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} placeholder="Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="prewalkDescription"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Description Template</FormLabel>
                                <FormControl>
                                  <Textarea {...field} value={field.value || ""} placeholder="Pre-walk inspection for {jobTypes}" />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </>
                      )}
                    </div>

                    <div className="space-y-4 border-t pt-4">
                      <h3 className="text-lg font-medium">Subfloor Pre-walk Configuration</h3>

                      <FormField
                        control={categoryForm.control}
                        name="requiresSubfloorPrewalk"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                            <div className="space-y-0.5">
                              <FormLabel>Requires Subfloor Pre-walk</FormLabel>
                            </div>
                            <FormControl>
                              <Switch
                                checked={field.value ?? false}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      {categoryForm.watch("requiresSubfloorPrewalk") && (
                        <>
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={categoryForm.control}
                              name="subfloorPrewalkDaysInAdvance"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Days Before Install</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 10)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={categoryForm.control}
                              name="subfloorPrewalkEstimatedDuration"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Duration (minutes)</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 30)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <FormField
                            control={categoryForm.control}
                            name="subfloorPrewalkTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Single Task Template</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="subfloorPrewalkCombinedTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Combined Task Template</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="subfloorPrewalkDescription"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Description Template</FormLabel>
                                <FormControl>
                                  <Textarea {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </>
                      )}
                    </div>

                    <div className="space-y-4 border-t pt-4">
                      <h3 className="text-lg font-medium">Post-walk Configuration</h3>

                      <FormField
                        control={categoryForm.control}
                        name="requiresPostwalk"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                            <div className="space-y-0.5">
                              <FormLabel>Requires Post-walk</FormLabel>
                            </div>
                            <FormControl>
                              <Switch
                                checked={field.value ?? false}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      {categoryForm.watch("requiresPostwalk") && (
                        <>
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={categoryForm.control}
                              name="postwalkDaysAfter"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Days After Install</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 10)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={categoryForm.control}
                              name="postwalkEstimatedDuration"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Duration (minutes)</FormLabel>
                                  <FormControl>
                                    <Input 
                                      type="number" 
                                      {...field} 
                                      onChange={(e) => field.onChange(parseInt(e.target.value) || 20)}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <FormField
                            control={categoryForm.control}
                            name="postwalkTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Single Task Template</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="postwalkCombinedTaskTemplate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Combined Task Template</FormLabel>
                                <FormControl>
                                  <Input {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={categoryForm.control}
                            name="postwalkDescription"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Description Template</FormLabel>
                                <FormControl>
                                  <Textarea {...field} value={field.value || ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </>
                      )}
                    </div>

                    <div className="flex justify-end space-x-2 pt-4">
                      <Button type="button" variant="outline" onClick={() => setIsCategoryDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={createCategoryMutation.isPending || updateCategoryMutation.isPending}
                        data-testid="button-submit-category"
                      >
                        {editingCategory ? "Update Category" : "Create Category"}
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
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Pre-walk</TableHead>
                  <TableHead>Subfloor</TableHead>
                  <TableHead>Post-walk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No categories found. Create your first category to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  categories?.map((category) => (
                    <TableRow key={category.id} data-testid={`row-category-${category.id}`}>
                      <TableCell className="font-medium">{category.name}</TableCell>
                      <TableCell className="font-mono">{category.code}</TableCell>
                      <TableCell>
                        {category.requiresPrewalk ? (
                          <span className="text-green-600">{category.prewalkDaysInAdvance} days</span>
                        ) : (
                          <span className="text-gray-400">No</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {category.requiresSubfloorPrewalk ? (
                          <span className="text-purple-600">{category.subfloorPrewalkDaysInAdvance} days</span>
                        ) : (
                          <span className="text-gray-400">No</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {category.requiresPostwalk ? (
                          <span className="text-blue-600">{category.postwalkDaysAfter} days</span>
                        ) : (
                          <span className="text-gray-400">No</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {category.isActive ? (
                          <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">Active</span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs">Inactive</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditCategory(category)}
                            data-testid={`button-edit-category-${category.id}`}
                          >
                            <Edit size={16} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteCategory(category.id)}
                            className="text-red-600 hover:text-red-700"
                            data-testid={`button-delete-category-${category.id}`}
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
        </TabsContent>

        <TabsContent value="job-types" className="mt-6 space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">
              Job types are the individual product codes (L, T, C, etc.) that map to RFMS order numbers. Assign each to a category to inherit walk settings.
            </p>
            <Dialog open={isJobTypeDialogOpen} onOpenChange={setIsJobTypeDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleNewJobType} data-testid="button-add-job-type">
                  <Plus size={16} className="mr-2" />
                  Add Job Type
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {editingJobType ? "Edit Job Type" : "Add New Job Type"}
                  </DialogTitle>
                </DialogHeader>
                
                <Form {...jobTypeForm}>
                  <form onSubmit={jobTypeForm.handleSubmit(onJobTypeSubmit)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={jobTypeForm.control}
                        name="code"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Code *</FormLabel>
                            <FormControl>
                              <Input {...field} maxLength={2} placeholder="L" data-testid="input-jobtype-code" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={jobTypeForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name *</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="LVP/Laminate" data-testid="input-jobtype-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={jobTypeForm.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description</FormLabel>
                          <FormControl>
                            <Textarea {...field} value={field.value || ""} placeholder="Optional description" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={jobTypeForm.control}
                      name="categoryId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "__none__" ? null : value)} 
                            value={field.value || "__none__"}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-jobtype-category">
                                <SelectValue placeholder="Select a category" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="__none__">Uncategorized</SelectItem>
                              {categories?.map((category) => (
                                <SelectItem key={category.id} value={category.id}>
                                  {category.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={jobTypeForm.control}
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

                    <div className="flex justify-end space-x-2 pt-4">
                      <Button type="button" variant="outline" onClick={() => setIsJobTypeDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={createJobTypeMutation.isPending || updateJobTypeMutation.isPending}
                        data-testid="button-submit-job-type"
                      >
                        {editingJobType ? "Update Job Type" : "Create Job Type"}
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
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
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
                    <TableRow key={jobType.id} data-testid={`row-jobtype-${jobType.id}`}>
                      <TableCell className="font-mono font-semibold">{jobType.code}</TableCell>
                      <TableCell className="font-medium">{jobType.name}</TableCell>
                      <TableCell>
                        <span className={jobType.categoryId ? "text-blue-600" : "text-gray-400"}>
                          {getCategoryName(jobType.categoryId)}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-gray-500">{jobType.description}</TableCell>
                      <TableCell>
                        {jobType.isActive ? (
                          <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">Active</span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs">Inactive</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEditJobType(jobType)}
                            data-testid={`button-edit-jobtype-${jobType.id}`}
                          >
                            <Edit size={16} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteJobType(jobType.id)}
                            className="text-red-600 hover:text-red-700"
                            data-testid={`button-delete-jobtype-${jobType.id}`}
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
