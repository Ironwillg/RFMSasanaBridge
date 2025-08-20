import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSubdivisionSchema, type Subdivision, type Company, type Contact } from "@shared/schema";
import SubdivisionRowExpanded from "@/components/SubdivisionRowExpanded";
import { z } from "zod";
import { Pencil, Trash2, Plus, MapPin, Building, Home, Search, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useEffect } from "react";

const subdivisionFormSchema = insertSubdivisionSchema.extend({
  id: z.string().optional(),
});

type SubdivisionFormData = z.infer<typeof subdivisionFormSchema>;

type SortField = 'name' | 'code' | 'town' | 'company' | 'isActive';
type SortOrder = 'asc' | 'desc' | 'none';

// Simple product lines display component
function ProductLinesDisplay({ subdivisionId }: { subdivisionId: string }) {
  const { data: ranges = [] } = useQuery({
    queryKey: ["/api/subdivisions", subdivisionId, "product-ranges"],
  });
  
  const { data: productTypes = [] } = useQuery({
    queryKey: ["/api/product-types"],
  });

  if (ranges.length === 0) {
    return <span className="text-muted-foreground text-xs">No product lines</span>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {ranges.map((range: any) => {
        const productType = productTypes.find((pt: any) => pt.id === range.productTypeId);
        return (
          <span key={range.id} className="inline-flex items-center bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded text-xs">
            {productType?.name || 'Unknown'} ({range.startLot}-{range.endLot})
          </span>
        );
      })}
    </div>
  );
}

export default function SubdivisionsPage() {
  const [editingSubdivision, setEditingSubdivision] = useState<Subdivision | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  
  // Sorting and filtering state
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [companyFilter, setCompanyFilter] = useState<string>('all');



  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch subdivisions data
  const { data = [], isLoading } = useQuery({
    queryKey: ["/api/subdivisions"],
  });



  const form = useForm<SubdivisionFormData>({
    resolver: zodResolver(subdivisionFormSchema),
    defaultValues: {
      name: "",
      code: "",
      town: "",
      companyId: "",
      asanaProjectId: "",
      asanaProjectName: "",
      currentCm1Id: "",
      currentCm2Id: "",
      currentCm3Id: "",
      prewalkTechnicianId: "",
      concreteContactId: "",
      framingContactId: "",
      drywallContactId: "",
      plumbingContactId: "",
      hvacContactId: "",
      trimCarpenterContactId: "",
      isActive: true,
    },
  });

  // Use subdivisions data from above query
  const subdivisions = data as Subdivision[];
  const subdivisionsLoading = isLoading;

  // Fetch companies
  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Fetch contacts
  const { data: contacts = [] } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  // Create subdivision mutation
  const createSubdivisionMutation = useMutation({
    mutationFn: (data: SubdivisionFormData) => apiRequest("POST", "/api/subdivisions", data),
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
      apiRequest("PUT", `/api/subdivisions/${id}`, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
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
    mutationFn: (id: string) => apiRequest("DELETE", `/api/subdivisions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      toast({ title: "Subdivision deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete subdivision", variant: "destructive" });
    },
  });

  const onSubmit = (data: SubdivisionFormData) => {
    // Convert empty strings to null for contact fields
    const cleanedData = {
      ...data,
      currentCm1Id: data.currentCm1Id || null,
      currentCm2Id: data.currentCm2Id || null,
      currentCm3Id: data.currentCm3Id || null,
      prewalkTechnicianId: data.prewalkTechnicianId || null,
      companyId: data.companyId || null,
    };

    if (editingSubdivision) {
      updateSubdivisionMutation.mutate({ ...cleanedData, id: editingSubdivision.id });
    } else {
      createSubdivisionMutation.mutate(cleanedData);
    }
  };

  const openEditDialog = (subdivisionId: string) => {
    // Find the most up-to-date subdivision data from the current subdivisions array
    const subdivision = subdivisions.find(s => s.id === subdivisionId);
    if (!subdivision) {
      console.error('Subdivision not found:', subdivisionId);
      return;
    }

    setEditingSubdivision(subdivision);
    form.reset({
      name: subdivision.name,
      code: subdivision.code,
      town: subdivision.town || "",
      companyId: subdivision.companyId || undefined,
      asanaProjectId: subdivision.asanaProjectId || "",
      asanaProjectName: subdivision.asanaProjectName || "",
      currentCm1Id: subdivision.currentCm1Id || "",
      currentCm2Id: subdivision.currentCm2Id || "",
      currentCm3Id: subdivision.currentCm3Id || "",
      prewalkTechnicianId: subdivision.prewalkTechnicianId || "",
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

  const getContactName = (contactId: string | null) => {
    if (!contactId) return null;
    const contact = contacts.find((c: Contact) => c.id === contactId);
    return contact?.name || null;
  };

  // Sorting function
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Cycle through: asc -> desc -> none -> asc
      if (sortOrder === 'asc') setSortOrder('desc');
      else if (sortOrder === 'desc') setSortOrder('none');
      else setSortOrder('asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filter and sort subdivisions
  const filteredAndSortedSubdivisions = React.useMemo(() => {
    let filtered = subdivisions.filter((subdivision: Subdivision) => {
      // Text filter (name, code, town)
      const matchesText = filterText === '' || 
        subdivision.name.toLowerCase().includes(filterText.toLowerCase()) ||
        subdivision.code.toLowerCase().includes(filterText.toLowerCase()) ||
        (subdivision.town || '').toLowerCase().includes(filterText.toLowerCase());
      
      // Status filter
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'active' && subdivision.isActive) ||
        (statusFilter === 'inactive' && !subdivision.isActive);
      
      // Company filter
      const matchesCompany = companyFilter === 'all' || subdivision.companyId === companyFilter;
      
      return matchesText && matchesStatus && matchesCompany;
    });

    // Sort if needed
    if (sortOrder !== 'none') {
      filtered.sort((a: Subdivision, b: Subdivision) => {
        let aValue, bValue;
        
        switch (sortField) {
          case 'name':
            aValue = a.name.toLowerCase();
            bValue = b.name.toLowerCase();
            break;
          case 'code':
            aValue = a.code.toLowerCase();
            bValue = b.code.toLowerCase();
            break;
          case 'town':
            aValue = (a.town || '').toLowerCase();
            bValue = (b.town || '').toLowerCase();
            break;
          case 'company':
            aValue = getCompanyName(a.companyId).toLowerCase();
            bValue = getCompanyName(b.companyId).toLowerCase();
            break;
          case 'isActive':
            aValue = a.isActive ? 1 : 0;
            bValue = b.isActive ? 1 : 0;
            break;
          default:
            return 0;
        }
        
        if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [subdivisions, filterText, statusFilter, companyFilter, sortField, sortOrder, companies, getCompanyName]);

  // Get sort icon for column headers
  const getSortIcon = (field: SortField) => {
    if (sortField !== field || sortOrder === 'none') {
      return <ArrowUpDown className="h-4 w-4 text-muted-foreground" />;
    }
    return sortOrder === 'asc' ? 
      <ArrowUp className="h-4 w-4 text-blue-600" /> : 
      <ArrowDown className="h-4 w-4 text-blue-600" />;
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
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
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
                        <Select onValueChange={field.onChange} value={field.value || ""}>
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

                {/* Construction Managers and Prewalk Technician */}
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="currentCm1Id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current CM 1</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select CM 1" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact: Contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} - {contact.title}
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
                    name="currentCm2Id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current CM 2</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select CM 2" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact: Contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} - {contact.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="currentCm3Id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current CM 3</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select CM 3" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact: Contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} - {contact.title}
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
                    name="prewalkTechnicianId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prewalk Technician</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select technician" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact: Contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} - {contact.title}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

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

      {/* Filter Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Filters & Search</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, or town..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Status Filter */}
            <Select value={statusFilter} onValueChange={(value: 'all' | 'active' | 'inactive') => setStatusFilter(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
                <SelectItem value="inactive">Inactive Only</SelectItem>
              </SelectContent>
            </Select>

            {/* Company Filter */}
            <Select value={companyFilter} onValueChange={setCompanyFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by company" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Companies</SelectItem>
                {companies.map((company: Company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Clear Filters */}
            <Button 
              variant="outline" 
              onClick={() => {
                setFilterText('');
                setStatusFilter('all');
                setCompanyFilter('all');
                setSortField('name');
                setSortOrder('asc');
              }}
              className="w-full"
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Subdivisions ({filteredAndSortedSubdivisions.length} of {subdivisions.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[30px]">Type</TableHead>
                <TableHead>
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('name')}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    <div className="flex items-center gap-1">
                      Name
                      {getSortIcon('name')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('code')}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    <div className="flex items-center gap-1">
                      Code
                      {getSortIcon('code')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('company')}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    <div className="flex items-center gap-1">
                      Company
                      {getSortIcon('company')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('town')}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    <div className="flex items-center gap-1">
                      Town
                      {getSortIcon('town')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>CMs & Trades</TableHead>
                <TableHead>Product Lines</TableHead>
                <TableHead>Asana Project</TableHead>
                <TableHead>
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('isActive')}
                    className="h-auto p-0 font-medium hover:bg-transparent"
                  >
                    <div className="flex items-center gap-1">
                      Status
                      {getSortIcon('isActive')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedSubdivisions.map((subdivision: Subdivision) => {
                return (
                  <TableRow key={subdivision.id}>
                      <TableCell className="w-[30px]">
                        <Home className="h-4 w-4 text-muted-foreground" />
                      </TableCell>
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
                        <div className="text-xs space-y-1">
                          {/* CMs in compact format */}
                          <div className="flex flex-wrap gap-1">
                            {[
                              { id: subdivision.currentCm1Id, label: "CM1" },
                              { id: subdivision.currentCm2Id, label: "CM2" },
                              { id: subdivision.currentCm3Id, label: "CM3" },
                              { id: subdivision.prewalkTechnicianId, label: "PW" }
                            ].map(({ id, label }) => {
                              const name = getContactName(id);
                              return name ? (
                                <span key={label} className="inline-flex items-center gap-0.5 bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs">
                                  {label}: {name.split(' ')[0]}
                                </span>
                              ) : null;
                            }).filter(Boolean)}
                          </div>
                          
                          {/* Trade assignments in compact format */}
                          <div className="flex flex-wrap gap-1 pt-1">
                            {[
                              { id: subdivision.concreteContactId, label: "Concrete", icon: "🏗️" },
                              { id: subdivision.framingContactId, label: "Frame", icon: "🔨" },
                              { id: subdivision.drywallContactId, label: "Drywall", icon: "🧱" },
                              { id: subdivision.plumbingContactId, label: "Plumb", icon: "🔧" },
                              { id: subdivision.hvacContactId, label: "HVAC", icon: "🌡️" },
                              { id: subdivision.trimCarpenterContactId, label: "Trim", icon: "✂️" }
                            ].map(({ id, label, icon }) => {
                              const name = getContactName(id);
                              return name ? (
                                <span key={label} className="inline-flex items-center gap-0.5 bg-green-100 text-green-800 px-1.5 py-0.5 rounded text-xs">
                                  {icon} {name.split(' ')[0]}
                                </span>
                              ) : null;
                            }).filter(Boolean)}
                          </div>
                          
                          {![subdivision.currentCm1Id, subdivision.currentCm2Id, subdivision.currentCm3Id, subdivision.prewalkTechnicianId, subdivision.concreteContactId, subdivision.framingContactId, subdivision.drywallContactId, subdivision.plumbingContactId, subdivision.hvacContactId, subdivision.trimCarpenterContactId].some(Boolean) && (
                            <span className="text-muted-foreground text-xs">No assignments</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <ProductLinesDisplay subdivisionId={subdivision.id} />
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
                            onClick={() => openEditDialog(subdivision.id)}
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
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}