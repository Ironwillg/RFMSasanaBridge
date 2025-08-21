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
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useEffect } from "react";

const subdivisionFormSchema = insertSubdivisionSchema.extend({
  id: z.string().optional(),
  lotRanges: z.string().optional(),
  productTypeName: z.string().optional(),
  isAddingProductType: z.boolean().optional(), // For editing product line labels
  syncEnabled: z.boolean().optional().default(true), // Controls whether subdivision participates in sync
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
      isAddingProductType: false,
      isActive: true,
      syncEnabled: true,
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
    mutationFn: (data: SubdivisionFormData) => apiRequest("/api/subdivisions", "POST", data),
    onSuccess: () => {
      console.log("Subdivision creation successful");
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Subdivision created successfully", description: "New subdivision has been added to the system" });
    },
    onError: (error) => {
      console.error("Subdivision creation failed:", error);
      toast({ title: "Failed to create subdivision", variant: "destructive", description: String(error) });
    },
  });

  // Update subdivision mutation
  const updateSubdivisionMutation = useMutation({
    mutationFn: ({ id, ...data }: SubdivisionFormData & { id: string }) =>
      apiRequest(`/api/subdivisions/${id}`, "PUT", data),
    onSuccess: async () => {
      console.log("Subdivision update successful");
      await queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      setIsDialogOpen(false);
      setEditingSubdivision(null);
      form.reset();
      toast({ title: "Subdivision updated successfully", description: "Changes have been saved to the subdivision" });
    },
    onError: (error) => {
      console.error("Subdivision update failed:", error);
      toast({ title: "Failed to update subdivision", variant: "destructive", description: String(error) });
    },
  });

  // Delete subdivision mutation
  const deleteSubdivisionMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/subdivisions/${id}`, "DELETE"),
    onSuccess: () => {
      console.log("Subdivision deletion successful");
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      toast({ title: "Subdivision deleted successfully", description: "Subdivision has been removed from the system" });
    },
    onError: (error) => {
      console.error("Subdivision deletion failed:", error);
      toast({ title: "Failed to delete subdivision", variant: "destructive", description: String(error) });
    },
  });

  // Toggle sync status mutation
  const toggleSyncMutation = useMutation({
    mutationFn: ({ id, syncEnabled }: { id: string; syncEnabled: boolean }) =>
      apiRequest(`/api/subdivisions/${id}`, "PATCH", { syncEnabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      toast({ title: "Sync status updated", description: "Subdivision sync setting has been updated" });
    },
    onError: (error) => {
      console.error("Sync toggle failed:", error);
      toast({ title: "Failed to update sync status", variant: "destructive", description: String(error) });
    },
  });

  const onSubmit = async (data: SubdivisionFormData) => {
    // If adding a new product type (when isAddingProductType is true)
    if (data.isAddingProductType && data.productTypeName && editingSubdivision) {
      try {
        // Create the new product type first
        const response = await apiRequest("/api/product-types", "POST", {
          name: data.productTypeName,
          description: `Product type for ${editingSubdivision.name}`
        });
        const newProductType = await response.json();

        // Create a product range for this subdivision with the new product type
        await apiRequest("/api/subdivision-product-ranges", "POST", {
          subdivisionId: editingSubdivision.id,
          productTypeId: newProductType.id,
          startLot: 1,
          endLot: 9999, // Default range, user can edit later
          currentCm1Id: data.currentCm1Id || null,
          currentCm2Id: data.currentCm2Id || null,
          currentCm3Id: data.currentCm3Id || null,
          prewalkTechnicianId: data.prewalkTechnicianId || null,
          concreteContactId: data.concreteContactId || null,
          framingContactId: data.framingContactId || null,
          drywallContactId: data.drywallContactId || null,
          plumbingContactId: data.plumbingContactId || null,
          hvacContactId: data.hvacContactId || null,
        });

        // Invalidate caches to refresh the UI
        queryClient.invalidateQueries({ queryKey: ["/api/product-types"] });
        queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
        queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
        
        setIsDialogOpen(false);
        setEditingSubdivision(null);
        form.reset();
        toast({ title: "Product line added successfully" });
        return;
      } catch (error) {
        toast({ title: "Failed to add product line", variant: "destructive" });
        return;
      }
    }

    // If editing a product line and productTypeName is provided, update the product type first
    if (data.productTypeName && editingSubdivision && !data.isAddingProductType) {
      try {
        // Find the product type being edited from the current row data
        const currentRow = filteredAndSortedRows.find(row => row.id === editingSubdivision.id && row.isProductLine);
        if (currentRow) {
          // Find the product type ID from product types array
          const productType = productTypes.find((pt: any) => pt.name === currentRow.productType);
          if (productType && productType.name !== data.productTypeName) {
            // Update the product type name
            await apiRequest(`/api/product-types/${productType.id}`, "PATCH", {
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
      // Remove productTypeName and isAddingProductType from subdivision data as they're handled separately
      productTypeName: undefined,
      isAddingProductType: undefined,
    };

    if (editingSubdivision) {
      updateSubdivisionMutation.mutate({ ...cleanedData, id: editingSubdivision.id });
    } else {
      createSubdivisionMutation.mutate(cleanedData);
    }
  };

  const openEditDialog = (subdivisionId: string, isProductLine?: boolean, productTypeName?: string, isAddingProductType?: boolean) => {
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
        concreteContactId: subdivision.concreteContactId || "",
        framingContactId: subdivision.framingContactId || "",
        drywallContactId: subdivision.drywallContactId || "",
        plumbingContactId: subdivision.plumbingContactId || "",
        hvacContactId: subdivision.hvacContactId || "",
        isActive: subdivision.isActive ?? true,
        syncEnabled: subdivision.syncEnabled ?? true,
        productTypeName: productTypeName, // Add this field for editing product line
        isAddingProductType: isAddingProductType || false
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
        concreteContactId: subdivision.concreteContactId || "",
        framingContactId: subdivision.framingContactId || "",
        drywallContactId: subdivision.drywallContactId || "",
        plumbingContactId: subdivision.plumbingContactId || "",
        hvacContactId: subdivision.hvacContactId || "",
        isActive: subdivision.isActive ?? true,
        syncEnabled: subdivision.syncEnabled ?? true,
        isAddingProductType: isAddingProductType || false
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
    <div className="container mx-auto py-2 px-2">
      {/* Compact Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1">
          <Building className="h-4 w-4 text-gray-600" />
          <h1 className="text-lg font-bold text-gray-900">Subdivision Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} size="sm" className="h-7 px-2">
              <Plus className="h-3 w-3 mr-1" />
              <span className="text-xs">Add Subdivision</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader className="sticky top-0 bg-white z-50 pb-4 border-b shadow-sm">
              <DialogTitle className="text-lg">
                {editingSubdivision ? 
                  (form.getValues("productTypeName") ? 
                    `Edit Product Line: ${form.getValues("name")} - ${form.getValues("productTypeName")}` : 
                    `Edit Subdivision: ${form.getValues("name")}`
                  ) : 
                  "Create New Subdivision"
                }
              </DialogTitle>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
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
                        <FormLabel>Finish CM</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select Finish CM" />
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
                        <FormLabel>Framing CM</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select Framing CM" />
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
                        <FormLabel>CM3</FormLabel>
                        <FormControl>
                          <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select CM3" />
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

                {/* Trade Contact Assignments */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium text-gray-900">Trade Contacts</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="concreteContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Concrete Trade</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select concrete contact" />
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
                      name="framingContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Framing Trade</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select framing contact" />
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
                      name="drywallContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Drywall Trade</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select drywall contact" />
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
                      name="plumbingContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Plumber</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select plumber contact" />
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
                      name="hvacContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>HVAC</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? "" : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select HVAC contact" />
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
                </div>

                {/* Product Type Management */}
                {editingSubdivision && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-medium text-gray-900">Product Lines</h3>
                      {!form.getValues("productTypeName") && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            // Enable product type editing mode
                            form.setValue("productTypeName", "");
                            form.setValue("isAddingProductType", true);
                            // Force re-render to show the input field
                            form.trigger();
                          }}
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Add Product Line
                        </Button>
                      )}
                    </div>
                    
                    {(form.getValues("productTypeName") || form.getValues("isAddingProductType")) && (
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
                  </div>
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

                {/* Sync Control */}
                <FormField
                  control={form.control}
                  name="syncEnabled"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">
                          Sync Enabled
                        </FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Enable automated task sync for this subdivision
                        </div>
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

      {/* Compact Filters */}
      <div className="mb-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <Search className="h-3 w-3 text-gray-600" />
            <span className="text-xs font-medium text-gray-700">Filters:</span>
          </div>
          
          {/* Compact Search */}
          <div className="relative">
            <Input
              placeholder="Search..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="text-xs h-6 w-32 pr-2 pl-2"
            />
          </div>

          {/* Compact Status Filter */}
          <Select value={statusFilter} onValueChange={(value: 'all' | 'active' | 'inactive') => setStatusFilter(value)}>
            <SelectTrigger className="text-xs h-6 w-20">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>

          {/* Compact Company Filter */}
          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className="text-xs h-6 w-24">
              <SelectValue placeholder="Company" />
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

          {/* Clear Button */}
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => {
              setFilterText('');
              setStatusFilter('all');
              setCompanyFilter('all');
              setSortField('name');
              setSortOrder('asc');
            }}
            className="text-xs h-6 px-2"
          >
            Clear
          </Button>
        </div>
      </div>

      {/* Compact Subdivision List */}
      <div className="border rounded-md shadow-sm bg-white">
        {/* Compact Header */}
        <div className="px-3 py-2 border-b bg-gray-50">
          <h2 className="text-sm font-semibold text-gray-900">
            Product Lines ({filteredAndSortedRows.length} of {subdivisionProductLines.length})
          </h2>
        </div>
        
        {/* Compact Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="h-8">
                <TableHead className="text-xs p-2 w-28">
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('name')}
                    className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                  >
                    <div className="flex items-center gap-1">
                      Subdivision
                      {getSortIcon('name')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead className="text-xs p-2 w-36">Product Type & Ranges</TableHead>
                <TableHead className="text-xs p-2 w-12">
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('code')}
                    className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                  >
                    <div className="flex items-center gap-1">
                      Code
                      {getSortIcon('code')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead className="text-xs p-2 w-24">
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('company')}
                    className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                  >
                    <div className="flex items-center gap-1">
                      Company
                      {getSortIcon('company')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead className="text-xs p-2 w-20">
                  <Button 
                    variant="ghost" 
                    onClick={() => handleSort('town')}
                    className="h-auto p-0 font-medium hover:bg-transparent text-xs"
                  >
                    <div className="flex items-center gap-1">
                      Town
                      {getSortIcon('town')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead className="text-xs p-2 w-32">Contacts</TableHead>
                <TableHead className="text-xs p-2 w-24">Asana</TableHead>
                <TableHead className="text-xs p-2 w-16">Sync</TableHead>
                <TableHead className="text-xs p-2 w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedRows.map((row: any, index: number) => {
                return (
                  <TableRow 
                    key={`${row.id}-${row.productType || 'base'}-${index}`} 
                    className={`h-10 hover:bg-gray-50 ${!row.isActive ? 'bg-gray-50 opacity-60' : ''}`}
                  >
                      <TableCell className="text-xs p-2 font-medium w-28 truncate">{row.name}</TableCell>
                      <TableCell className="p-2 w-36">
                        <div className="space-y-0.5">
                          {row.isProductLine ? (
                            <>
                              <Badge variant="secondary" className="bg-purple-100 text-purple-800 text-xs px-1 py-0">
                                {row.productType}
                              </Badge>
                              <div className="flex flex-wrap gap-0.5">
                                {row.lotRanges.map((range: string, index: number) => (
                                  <span key={`${range}-${index}`} className="inline-flex items-center bg-purple-100 text-purple-800 px-1 py-0 rounded text-xs font-mono">
                                    {range}
                                  </span>
                                ))}
                              </div>
                            </>
                          ) : (
                            <span className="text-muted-foreground text-xs">All Products</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="p-2 w-12">
                        <Badge variant="outline" className="text-xs px-1 py-0">{row.code}</Badge>
                      </TableCell>
                      <TableCell className="text-xs p-2 w-24 truncate">{getCompanyName(row.companyId)}</TableCell>
                      <TableCell className="p-2 w-20">
                        {row.town && (
                          <div className="flex items-center gap-1 text-xs">
                            <MapPin className="h-2.5 w-2.5" />
                            <span className="truncate">{row.town}</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="p-2 w-32">
                        <div className="flex flex-wrap gap-0.5 text-xs">
                          {row.isProductLine ? (
                            row.constructionManagerId ? (
                              <span className="inline-flex items-center bg-blue-100 text-blue-800 px-1 py-0 rounded text-xs">
                                {getContactName(row.constructionManagerId)?.split(' ')[0] || 'Unknown'}
                              </span>
                            ) : (
                              Array.from(new Set(row.constructionManagerIds.filter(Boolean))).map((cmId: string, index: number) => (
                                <span key={`${cmId}-${index}`} className="inline-flex items-center bg-blue-100 text-blue-800 px-1 py-0 rounded text-xs">
                                  {getContactName(cmId)?.split(' ')[0] || 'Unknown'}
                                </span>
                              ))
                            )
                          ) : (
                            <>
                              {/* Construction Managers */}
                              {[
                                { id: row.currentCm1Id, label: "F" },
                                { id: row.currentCm2Id, label: "Fr" },
                                { id: row.currentCm3Id, label: "3" }
                              ].map(({ id, label }) => {
                                const name = getContactName(id);
                                return name ? (
                                  <span key={label} className="inline-flex items-center bg-blue-100 text-blue-800 px-1 py-0 rounded text-xs">
                                    {label}:{name.split(' ')[0]}
                                  </span>
                                ) : null;
                              }).filter(Boolean)}
                              
                              {/* Trade Contacts */}
                              {[
                                { id: row.concreteContactId, label: "C" },
                                { id: row.framingContactId, label: "Fr" },
                                { id: row.drywallContactId, label: "D" },
                                { id: row.plumbingContactId, label: "P" },
                                { id: row.hvacContactId, label: "H" }
                              ].map(({ id, label }) => {
                                const name = getContactName(id);
                                return name ? (
                                  <span key={label} className="inline-flex items-center bg-green-100 text-green-800 px-1 py-0 rounded text-xs">
                                    {label}:{name.split(' ')[0]}
                                  </span>
                                ) : null;
                              }).filter(Boolean)}
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="p-2 w-24">
                        {row.asanaProjectName ? (
                          <div className="text-xs">
                            <div className="font-medium truncate">{row.asanaProjectName}</div>
                            <div className="text-muted-foreground text-xs truncate">
                              {row.asanaProjectId}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">Not set</span>
                        )}
                      </TableCell>
                      <TableCell className="p-2 w-16">
                        {!row.isProductLine && (
                          <Switch
                            checked={row.syncEnabled ?? true}
                            onCheckedChange={(checked) => {
                              toggleSyncMutation.mutate({ id: row.id, syncEnabled: checked });
                            }}
                            disabled={toggleSyncMutation.isPending}
                            className="scale-75"
                          />
                        )}
                      </TableCell>
                      <TableCell className="p-2 w-20">
                        <div className="flex gap-0.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(row.id, row.isProductLine, row.productType)}
                            className="h-6 w-6 p-0"
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          {!row.isProductLine && !row.hasProductLines && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                openEditDialog(row.id, false, undefined, true); // Add isAddingProductType flag
                              }}
                              className="h-6 w-6 p-0 text-blue-600 hover:text-blue-700"
                              title="Add Product Line"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => deleteSubdivisionMutation.mutate(row.id)}
                            disabled={deleteSubdivisionMutation.isPending}
                            className="h-6 w-6 p-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}