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
  lotRanges: z.string().optional(),
  productTypeName: z.string().optional(), // For editing product line labels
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
      lotRanges: "",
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
      productTypeName: "",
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

  const onSubmit = async (data: SubdivisionFormData) => {
    // If editing a product line and productTypeName is provided, update the product type first
    if (data.productTypeName && editingSubdivision) {
      try {
        // Find the product type being edited from the current row data
        const currentRow = filteredAndSortedRows.find(row => row.id === editingSubdivision.id && row.isProductLine);
        if (currentRow) {
          // Find the product type ID from product types array
          const productType = productTypes.find((pt: any) => pt.name === currentRow.productType);
          if (productType && productType.name !== data.productTypeName) {
            // Update the product type name
            await apiRequest("PATCH", `/api/product-types/${productType.id}`, {
              name: data.productTypeName,
              description: productType.description
            });
            // Invalidate product types cache
            queryClient.invalidateQueries({ queryKey: ["/api/product-types"] });
            queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
          }
        }
      } catch (error) {
        toast({ title: "Failed to update product type", variant: "destructive" });
        return;
      }
    }

    // Convert empty strings to null for contact fields
    const cleanedData = {
      ...data,
      currentCm1Id: data.currentCm1Id || null,
      currentCm2Id: data.currentCm2Id || null,
      currentCm3Id: data.currentCm3Id || null,
      prewalkTechnicianId: data.prewalkTechnicianId || null,
      companyId: data.companyId || null,
      // Remove productTypeName from subdivision data as it's handled separately
      productTypeName: undefined,
    };

    if (editingSubdivision) {
      updateSubdivisionMutation.mutate({ ...cleanedData, id: editingSubdivision.id });
    } else {
      createSubdivisionMutation.mutate(cleanedData);
    }
  };

  const openEditDialog = (subdivisionId: string, isProductLine?: boolean, productTypeName?: string) => {
    // Find the most up-to-date subdivision data from the current subdivisions array
    const subdivision = subdivisions.find(s => s.id === subdivisionId);
    if (!subdivision) {
      console.error('Subdivision not found:', subdivisionId);
      return;
    }

    setEditingSubdivision(subdivision);
    
    // If editing a product line, we'll focus on the product type name field
    if (isProductLine && productTypeName) {
      form.reset({
        name: subdivision.name,
        code: subdivision.code,
        town: subdivision.town || "",
        lotRanges: subdivision.lotRanges || "",
        companyId: subdivision.companyId || undefined,
        asanaProjectId: subdivision.asanaProjectId || "",
        asanaProjectName: subdivision.asanaProjectName || "",
        currentCm1Id: subdivision.currentCm1Id || "",
        currentCm2Id: subdivision.currentCm2Id || "",
        currentCm3Id: subdivision.currentCm3Id || "",
        prewalkTechnicianId: subdivision.prewalkTechnicianId || "",
        isActive: subdivision.isActive ?? true,
        productTypeName: productTypeName, // Add this field for editing product line
      });
    } else {
      form.reset({
        name: subdivision.name,
        code: subdivision.code,
        town: subdivision.town || "",
        lotRanges: subdivision.lotRanges || "",
        companyId: subdivision.companyId || undefined,
        asanaProjectId: subdivision.asanaProjectId || "",
        asanaProjectName: subdivision.asanaProjectName || "",
        currentCm1Id: subdivision.currentCm1Id || "",
        currentCm2Id: subdivision.currentCm2Id || "",
        currentCm3Id: subdivision.currentCm3Id || "",
        prewalkTechnicianId: subdivision.prewalkTechnicianId || "",
        isActive: subdivision.isActive ?? true,
      });
    }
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

  // Get product ranges and types data
  const { data: allProductRanges = [] } = useQuery({
    queryKey: ["/api/subdivision-product-ranges"],
  });
  
  const { data: productTypes = [] } = useQuery({
    queryKey: ["/api/product-types"],
  });

  // Create expanded rows with product line details
  const subdivisionProductLines = React.useMemo(() => {
    const rows: any[] = [];
    
    subdivisions.forEach((subdivision: Subdivision) => {
      const subdivisionRanges = allProductRanges.filter((range: any) => range.subdivisionId === subdivision.id);
      
      if (subdivisionRanges.length === 0) {
        // Show subdivision without product lines
        rows.push({
          ...subdivision,
          isProductLine: false,
          displayName: subdivision.name,
          productType: null,
          lotRanges: [],
          constructionManagerIds: [],
          rangeIds: []
        });
      } else {
        // Group ranges by product type
        const rangesByProductType = subdivisionRanges.reduce((acc: any, range: any) => {
          const key = range.productTypeId;
          if (!acc[key]) {
            acc[key] = [];
          }
          acc[key].push(range);
          return acc;
        }, {});

        // Create one row per product type with all ranges
        Object.entries(rangesByProductType).forEach(([productTypeId, ranges]: [string, any]) => {
          const productType = productTypes.find((pt: any) => pt.id === productTypeId);
          const sortedRanges = ranges.sort((a: any, b: any) => a.startLot - b.startLot);
          
          rows.push({
            ...subdivision,
            isProductLine: true,
            displayName: `${subdivision.name} - ${productType?.name || 'Unknown'}`,
            productType: productType?.name || 'Unknown',
            lotRanges: sortedRanges.map((r: any) => `${r.startLot}-${r.endLot}`),
            constructionManagerIds: sortedRanges.map((r: any) => r.constructionManagerId).filter(Boolean),
            rangeIds: sortedRanges.map((r: any) => r.id),
            // Use first range's CM if they're all the same, otherwise show multiple
            constructionManagerId: sortedRanges.length === 1 ? sortedRanges[0].constructionManagerId : 
              (new Set(sortedRanges.map((r: any) => r.constructionManagerId)).size === 1 ? 
                sortedRanges[0].constructionManagerId : null)
          });
        });
      }
    });
    
    return rows;
  }, [subdivisions, allProductRanges, productTypes]);

  // Filter and sort subdivision product lines
  const filteredAndSortedRows = React.useMemo(() => {
    let filtered = subdivisionProductLines.filter((row: any) => {
      // Text filter (name, code, town, product type)
      const matchesText = filterText === '' || 
        row.name.toLowerCase().includes(filterText.toLowerCase()) ||
        row.code.toLowerCase().includes(filterText.toLowerCase()) ||
        (row.town || '').toLowerCase().includes(filterText.toLowerCase()) ||
        (row.productType || '').toLowerCase().includes(filterText.toLowerCase());
      
      // Status filter
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'active' && row.isActive) ||
        (statusFilter === 'inactive' && !row.isActive);
      
      // Company filter
      const matchesCompany = companyFilter === 'all' || row.companyId === companyFilter;
      
      return matchesText && matchesStatus && matchesCompany;
    });

    // Sort if needed
    if (sortOrder !== 'none') {
      filtered.sort((a: any, b: any) => {
        let aValue, bValue;
        
        switch (sortField) {
          case 'name':
            aValue = a.displayName.toLowerCase();
            bValue = b.displayName.toLowerCase();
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
  }, [subdivisionProductLines, filterText, statusFilter, companyFilter, sortField, sortOrder, getCompanyName]);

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
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingSubdivision ? 
                  (form.getValues("productTypeName") ? "Edit Product Line" : "Edit Subdivision") : 
                  "Create New Subdivision"
                }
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

                {/* Product Type Name - Only show when editing product line */}
                {editingSubdivision && form.getValues("productTypeName") && (
                  <FormField
                    control={form.control}
                    name="productTypeName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Product Type Name</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., Horizon, Traditional, Andare" 
                            {...field} 
                            value={field.value || ""} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Lot Ranges - Simple text field */}
                <FormField
                  control={form.control}
                  name="lotRanges"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lot Ranges</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., 1-68, 69-105, 142-176" 
                          {...field} 
                          value={field.value || ""} 
                        />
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
            Product Lines ({filteredAndSortedRows.length} of {subdivisionProductLines.length})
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
                      Subdivision Name
                      {getSortIcon('name')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>Product Type</TableHead>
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
                <TableHead>CM & Trades</TableHead>
                <TableHead>Lot Range</TableHead>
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
              {filteredAndSortedRows.map((row: any, index: number) => {
                return (
                  <TableRow key={`${row.id}-${row.productType || 'base'}-${index}`}>
                      <TableCell className="w-[30px]">
                        {row.isProductLine ? (
                          <div className="h-4 w-4 bg-purple-200 rounded-sm flex items-center justify-center text-xs font-bold text-purple-800">
                            P
                          </div>
                        ) : (
                          <Home className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell>
                        {row.isProductLine ? (
                          <Badge variant="secondary" className="bg-purple-100 text-purple-800">
                            {row.productType}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.code}</Badge>
                      </TableCell>
                      <TableCell>{getCompanyName(row.companyId)}</TableCell>
                      <TableCell>
                        {row.town && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {row.town}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs space-y-1">
                          {/* Show CMs for this product line */}
                          <div className="flex flex-wrap gap-1">
                            {row.isProductLine ? (
                              row.constructionManagerId ? (
                                // Single CM for all ranges
                                <span className="inline-flex items-center gap-0.5 bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs font-medium">
                                  CM: {getContactName(row.constructionManagerId)?.split(' ')[0] || 'Unknown'}
                                </span>
                              ) : (
                                // Multiple CMs for different ranges
                                [...new Set(row.constructionManagerIds.filter(Boolean))].map((cmId: string, index: number) => (
                                  <span key={`${cmId}-${index}`} className="inline-flex items-center gap-0.5 bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs font-medium">
                                    CM: {getContactName(cmId)?.split(' ')[0] || 'Unknown'}
                                  </span>
                                ))
                              )
                            ) : (
                              // Show subdivision-level CMs for non-product lines
                              [
                                { id: row.currentCm1Id, label: "CM1" },
                                { id: row.currentCm2Id, label: "CM2" },
                                { id: row.currentCm3Id, label: "CM3" },
                                { id: row.prewalkTechnicianId, label: "PW" }
                              ].map(({ id, label }) => {
                                const name = getContactName(id);
                                return name ? (
                                  <span key={label} className="inline-flex items-center gap-0.5 bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs">
                                    {label}: {name.split(' ')[0]}
                                  </span>
                                ) : null;
                              }).filter(Boolean)
                            )}
                          </div>
                          
                          {/* Trade assignments in compact format */}
                          <div className="flex flex-wrap gap-1 pt-1">
                            {[
                              { id: row.concreteContactId, label: "Concrete", icon: "🏗️" },
                              { id: row.framingContactId, label: "Frame", icon: "🔨" },
                              { id: row.drywallContactId, label: "Drywall", icon: "🧱" },
                              { id: row.plumbingContactId, label: "Plumb", icon: "🔧" },
                              { id: row.hvacContactId, label: "HVAC", icon: "🌡️" },
                              { id: row.trimCarpenterContactId, label: "Trim", icon: "✂️" }
                            ].map(({ id, label, icon }) => {
                              const name = getContactName(id);
                              return name ? (
                                <span key={label} className="inline-flex items-center gap-0.5 bg-green-100 text-green-800 px-1.5 py-0.5 rounded text-xs">
                                  {icon} {name.split(' ')[0]}
                                </span>
                              ) : null;
                            }).filter(Boolean)}
                          </div>
                          
                          {/* Show message if no assignments */}
                          {!row.constructionManagerId && (!row.constructionManagerIds || row.constructionManagerIds.length === 0) && ![row.currentCm1Id, row.currentCm2Id, row.currentCm3Id, row.prewalkTechnicianId, row.concreteContactId, row.framingContactId, row.drywallContactId, row.plumbingContactId, row.hvacContactId, row.trimCarpenterContactId].some(Boolean) && (
                            <span className="text-muted-foreground text-xs">No assignments</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {row.isProductLine ? (
                          <div className="flex flex-wrap gap-1">
                            {row.lotRanges.map((range: string, index: number) => (
                              <span key={`${range}-${index}`} className="inline-flex items-center bg-purple-100 text-purple-800 px-2 py-1 rounded text-sm font-medium">
                                {range}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">No product lines</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {row.asanaProjectName ? (
                          <div className="text-sm">
                            <div className="font-medium">{row.asanaProjectName}</div>
                            <div className="text-muted-foreground text-xs">
                              {row.asanaProjectId}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Not configured</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.isActive ? "default" : "secondary"}>
                          {row.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(row.id, row.isProductLine, row.productType)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteSubdivisionMutation.mutate(row.id)}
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