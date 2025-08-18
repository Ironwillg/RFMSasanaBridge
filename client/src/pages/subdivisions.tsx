import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSubdivisionSchema, type Subdivision, type Company } from "@shared/schema";
import { z } from "zod";
import { Pencil, Trash2, Plus, MapPin, Building } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const subdivisionFormSchema = insertSubdivisionSchema.extend({
  id: z.string().optional(),
});

type SubdivisionFormData = z.infer<typeof subdivisionFormSchema>;

export default function SubdivisionsPage() {
  const [editingSubdivision, setEditingSubdivision] = useState<Subdivision | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<SubdivisionFormData>({
    resolver: zodResolver(subdivisionFormSchema),
    defaultValues: {
      name: "",
      code: "",
      town: "",
      companyId: "",
      asanaProjectId: "",
      asanaProjectName: "",
      isActive: true,
    },
  });

  // Fetch subdivisions
  const { data: subdivisions = [], isLoading: subdivisionsLoading } = useQuery<Subdivision[]>({
    queryKey: ["/api/subdivisions"],
  });

  // Fetch companies
  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Create subdivision mutation
  const createSubdivisionMutation = useMutation({
    mutationFn: (data: SubdivisionFormData) => apiRequest("/api/subdivisions", "POST", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Subdivision created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create subdivision", variant: "destructive" });
    },
  });

  // Update subdivision mutation
  const updateSubdivisionMutation = useMutation({
    mutationFn: ({ id, ...data }: SubdivisionFormData & { id: string }) =>
      apiRequest(`/api/subdivisions/${id}`, "PUT", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      setIsDialogOpen(false);
      setEditingSubdivision(null);
      form.reset();
      toast({ title: "Subdivision updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update subdivision", variant: "destructive" });
    },
  });

  // Delete subdivision mutation
  const deleteSubdivisionMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/subdivisions/${id}`, "DELETE"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      toast({ title: "Subdivision deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete subdivision", variant: "destructive" });
    },
  });

  const onSubmit = (data: SubdivisionFormData) => {
    if (editingSubdivision) {
      updateSubdivisionMutation.mutate({ ...data, id: editingSubdivision.id });
    } else {
      createSubdivisionMutation.mutate(data);
    }
  };

  const openEditDialog = (subdivision: Subdivision) => {
    setEditingSubdivision(subdivision);
    form.reset({
      name: subdivision.name,
      code: subdivision.code,
      town: subdivision.town || "",
      companyId: subdivision.companyId || undefined,
      asanaProjectId: subdivision.asanaProjectId || "",
      asanaProjectName: subdivision.asanaProjectName || "",
      isActive: subdivision.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingSubdivision(null);
    form.reset();
    setIsDialogOpen(true);
  };

  const getCompanyName = (companyId: string | null) => {
    if (!companyId) return "No Company";
    const company = companies.find((c: Company) => c.id === companyId);
    return company?.name || "Unknown Company";
  };

  if (subdivisionsLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading subdivisions...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building className="h-6 w-6" />
          <h1 className="text-2xl font-bold">Subdivision Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog}>
              <Plus className="h-4 w-4 mr-2" />
              Add Subdivision
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingSubdivision ? "Edit Subdivision" : "Create New Subdivision"}
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter subdivision name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Enter 2-character code (e.g., AB, AS, GT)" 
                          maxLength={2}
                          style={{ textTransform: 'uppercase' }}
                          {...field} 
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="companyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company</FormLabel>
                      <FormControl>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select company" />
                          </SelectTrigger>
                          <SelectContent>
                            {companies.map((company: Company) => (
                              <SelectItem key={company.id} value={company.id}>
                                {company.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="town"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Town</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter town name" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="asanaProjectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asana Project ID</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter Asana project ID" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="asanaProjectName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Asana Project Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter Asana project name" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      createSubdivisionMutation.isPending || updateSubdivisionMutation.isPending
                    }
                  >
                    {editingSubdivision ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Subdivisions ({subdivisions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Town</TableHead>
                <TableHead>Asana Project</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subdivisions.map((subdivision: Subdivision) => (
                <TableRow key={subdivision.id}>
                  <TableCell className="font-medium">{subdivision.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{subdivision.code}</Badge>
                  </TableCell>
                  <TableCell>{getCompanyName(subdivision.companyId)}</TableCell>
                  <TableCell>
                    {subdivision.town && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {subdivision.town}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {subdivision.asanaProjectName ? (
                      <div className="text-sm">
                        <div className="font-medium">{subdivision.asanaProjectName}</div>
                        <div className="text-muted-foreground text-xs">
                          {subdivision.asanaProjectId}
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Not configured</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={subdivision.isActive ? "default" : "secondary"}>
                      {subdivision.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(subdivision)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteSubdivisionMutation.mutate(subdivision.id)}
                        disabled={deleteSubdivisionMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}