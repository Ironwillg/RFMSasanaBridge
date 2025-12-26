import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertSubdivisionProductRangeSchema, type Subdivision, type Contact, type ProductType, type SubdivisionProductRange } from "@shared/schema";
import { z } from "zod";
import { Plus, Edit, Trash2, Home, Wrench, HardHat } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const productRangeFormSchema = insertSubdivisionProductRangeSchema.extend({
  id: z.string().optional(),
});

type ProductRangeFormData = z.infer<typeof productRangeFormSchema>;

interface SubdivisionRowExpandedProps {
  subdivision: Subdivision;
  contacts: Contact[];
}

export default function SubdivisionRowExpanded({ subdivision, contacts }: SubdivisionRowExpandedProps) {
  const [editingRange, setEditingRange] = useState<SubdivisionProductRange | null>(null);
  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
  const [isTradeDialogOpen, setIsTradeDialogOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Parse subdivision lot ranges to get intelligent defaults
  const getIntelligentLotDefaults = () => {
    const lotRanges = subdivision.lotRanges || "";
    const ranges = lotRanges.split(/[,\s]+/).filter(Boolean);
    const firstRange = ranges[0];
    let startLot = 1;
    let endLot = 100;
    
    if (firstRange && firstRange.includes('-')) {
      const [start, end] = firstRange.split('-');
      startLot = parseInt(start) || 1;
      endLot = parseInt(end) || 100;
    }
    
    return { startLot, endLot };
  };

  const { startLot: defaultStartLot, endLot: defaultEndLot } = getIntelligentLotDefaults();

  // Product range form
  const productForm = useForm<ProductRangeFormData>({
    resolver: zodResolver(productRangeFormSchema),
    defaultValues: {
      subdivisionId: subdivision.id,
      productTypeId: "",
      startLot: defaultStartLot,
      endLot: defaultEndLot,
      constructionManagerId: subdivision.currentCm1Id || undefined, // Inherit subdivision's primary CM
    },
  });

  // Trade assignment form
  const tradeForm = useForm<{
    concreteContactId?: string;
    framingContactId?: string;
    drywallContactId?: string;
    plumbingContactId?: string;
    hvacContactId?: string;
    trimCarpenterContactId?: string;
    prewalkTechnicianId?: string;
  }>({
    defaultValues: {
      concreteContactId: subdivision.concreteContactId || undefined,
      framingContactId: subdivision.framingContactId || undefined,
      drywallContactId: subdivision.drywallContactId || undefined,
      plumbingContactId: subdivision.plumbingContactId || undefined,
      hvacContactId: subdivision.hvacContactId || undefined,
      trimCarpenterContactId: subdivision.trimCarpenterContactId || undefined,
      prewalkTechnicianId: subdivision.prewalkTechnicianId || undefined,
    },
  });

  // Filter contacts to only show internal employees for pre-walk technician selection
  const internalContacts = contacts.filter(c => c.isInternal);

  // Fetch product types
  const { data: productTypes = [] } = useQuery<ProductType[]>({
    queryKey: ["/api/product-types"],
  });

  // Fetch subdivision product ranges
  const { data: ranges = [], isLoading } = useQuery({
    queryKey: ["/api/subdivisions", subdivision.id, "product-ranges"],
    queryFn: async () => {
      const response = await fetch(`/api/subdivisions/${subdivision.id}/product-ranges`);
      if (!response.ok) {
        throw new Error('Failed to fetch product ranges');
      }
      return response.json() as Promise<SubdivisionProductRange[]>;
    },
  });

  // Create range mutation
  const createRangeMutation = useMutation({
    mutationFn: (data: ProductRangeFormData) =>
      apiRequest("POST", `/api/subdivisions/${subdivision.id}/product-ranges`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivision.id, "product-ranges"] });
      setIsProductDialogOpen(false);
      setEditingRange(null);
      productForm.reset();
      toast({ title: "Product range created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create product range", variant: "destructive" });
    },
  });

  // Update range mutation
  const updateRangeMutation = useMutation({
    mutationFn: ({ id, ...data }: ProductRangeFormData & { id: string }) =>
      apiRequest("PUT", `/api/subdivision-product-ranges/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivision.id, "product-ranges"] });
      setIsProductDialogOpen(false);
      setEditingRange(null);
      productForm.reset();
      toast({ title: "Product range updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update product range", variant: "destructive" });
    },
  });

  // Delete range mutation
  const deleteRangeMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/subdivision-product-ranges/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivision.id, "product-ranges"] });
      toast({ title: "Product range deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete product range", variant: "destructive" });
    },
  });

  // Update trade assignments mutation
  const updateTradesMutation = useMutation({
    mutationFn: (data: any) => apiRequest("PUT", `/api/subdivisions/${subdivision.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      setIsTradeDialogOpen(false);
      toast({ title: "Trade assignments updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update trade assignments", variant: "destructive" });
    },
  });

  const onSubmitProductRange = (data: ProductRangeFormData) => {
    if (editingRange) {
      updateRangeMutation.mutate({ ...data, id: editingRange.id });
    } else {
      createRangeMutation.mutate(data);
    }
  };

  const onSubmitTrades = (data: any) => {
    updateTradesMutation.mutate(data);
  };

  const openEditDialog = (range: SubdivisionProductRange) => {
    setEditingRange(range);
    productForm.reset({
      subdivisionId: subdivision.id,
      productTypeId: range.productTypeId || "",
      startLot: range.startLot,
      endLot: range.endLot,
      constructionManagerId: range.constructionManagerId || undefined,
    });
    setIsProductDialogOpen(true);
  };

  const getProductTypeName = (productTypeId: string | null) => {
    if (!productTypeId) return "Unknown";
    const productType = productTypes.find((pt) => pt.id === productTypeId);
    return productType?.name || "Unknown";
  };

  const getContactName = (contactId: string | null | undefined) => {
    if (!contactId) return "Not assigned";
    const contact = contacts.find((c) => c.id === contactId);
    return contact?.name || "Unknown contact";
  };

  return (
    <div className="space-y-4 p-4 bg-gray-50 border-t">
      {/* Product Lines Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Home className="h-5 w-5" />
            Product Lines & Lot Ranges
          </CardTitle>
          <Dialog open={isProductDialogOpen} onOpenChange={setIsProductDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={() => {
                setEditingRange(null);
                const { startLot, endLot } = getIntelligentLotDefaults();
                productForm.reset({
                  subdivisionId: subdivision.id,
                  productTypeId: "",
                  startLot: startLot,
                  endLot: endLot,
                  constructionManagerId: subdivision.currentCm1Id || undefined, // Inherit subdivision's primary CM
                });
              }}>
                <Plus className="h-4 w-4 mr-1" />
                Add Range
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingRange ? "Edit Product Range" : "Add Product Range"}
                </DialogTitle>
              </DialogHeader>
              <Form {...productForm}>
                <form onSubmit={productForm.handleSubmit(onSubmitProductRange)} className="space-y-4">
                  <FormField
                    control={productForm.control}
                    name="productTypeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Product Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select product type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {productTypes.map((type) => (
                              <SelectItem key={type.id} value={type.id}>
                                {type.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={productForm.control}
                      name="startLot"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Lot</FormLabel>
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
                      control={productForm.control}
                      name="endLot"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Lot</FormLabel>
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
                  </div>
                  <FormField
                    control={productForm.control}
                    name="constructionManagerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Construction Manager</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "__none__" ? null : value)} 
                          value={field.value || "__none__"}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select construction manager" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__none__">None</SelectItem>
                            {contacts.filter(c => c.title.includes('CM')).map((contact) => (
                              <SelectItem key={contact.id} value={contact.id}>
                                {contact.name} ({contact.title})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsProductDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createRangeMutation.isPending || updateRangeMutation.isPending}
                    >
                      {editingRange ? "Update" : "Create"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-4">Loading product ranges...</div>
          ) : ranges.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No product ranges defined. Add ranges to specify which lots contain different home types.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Type</TableHead>
                  <TableHead>Lot Range</TableHead>
                  <TableHead>Construction Manager</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ranges.map((range) => (
                  <TableRow key={range.id}>
                    <TableCell className="font-medium">
                      {getProductTypeName(range.productTypeId || null)}
                    </TableCell>
                    <TableCell>
                      {range.startLot} - {range.endLot}
                    </TableCell>
                    <TableCell>
                      {getContactName(range.constructionManagerId)}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditDialog(range)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteRangeMutation.mutate(range.id)}
                          disabled={deleteRangeMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Trade Assignments Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            Trade Assignments
          </CardTitle>
          <Dialog open={isTradeDialogOpen} onOpenChange={setIsTradeDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <HardHat className="h-4 w-4 mr-1" />
                Manage Trades
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Trade Contact Assignments</DialogTitle>
              </DialogHeader>
              <Form {...tradeForm}>
                <form onSubmit={tradeForm.handleSubmit(onSubmitTrades)} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={tradeForm.control}
                      name="concreteContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Concrete</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select concrete contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={tradeForm.control}
                      name="framingContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Framing</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select framing contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={tradeForm.control}
                      name="drywallContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Drywall</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select drywall contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={tradeForm.control}
                      name="plumbingContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Plumbing</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select plumbing contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={tradeForm.control}
                      name="hvacContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>HVAC</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select HVAC contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={tradeForm.control}
                      name="trimCarpenterContactId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Trim Carpenter</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select trim carpenter contact" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {contacts.map((contact) => (
                                <SelectItem key={contact.id} value={contact.id}>
                                  {contact.name} ({contact.title})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="border-t pt-4">
                    <FormField
                      control={tradeForm.control}
                      name="prewalkTechnicianId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Pre-Walk Technician (Internal Only)</FormLabel>
                          <Select 
                            onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                            value={field.value || "none"}
                          >
                            <FormControl>
                              <SelectTrigger data-testid="select-prewalk-technician">
                                <SelectValue placeholder="Select pre-walk technician" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">None</SelectItem>
                              {internalContacts.length === 0 ? (
                                <SelectItem value="__no_internal__" disabled>
                                  No internal contacts available
                                </SelectItem>
                              ) : (
                                internalContacts.map((contact) => (
                                  <SelectItem key={contact.id} value={contact.id}>
                                    {contact.name} ({contact.title})
                                  </SelectItem>
                                ))
                              )}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                          <p className="text-xs text-muted-foreground mt-1">
                            Only internal employees/subcontractors are shown
                          </p>
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsTradeDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={updateTradesMutation.isPending}
                    >
                      Update Trade Assignments
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Concrete:</strong> {getContactName(subdivision.concreteContactId)}
            </div>
            <div>
              <strong>Framing:</strong> {getContactName(subdivision.framingContactId)}
            </div>
            <div>
              <strong>Drywall:</strong> {getContactName(subdivision.drywallContactId)}
            </div>
            <div>
              <strong>Plumbing:</strong> {getContactName(subdivision.plumbingContactId)}
            </div>
            <div>
              <strong>HVAC:</strong> {getContactName(subdivision.hvacContactId)}
            </div>
            <div>
              <strong>Trim Carpenter:</strong> {getContactName(subdivision.trimCarpenterContactId)}
            </div>
          </div>
          <div className="border-t mt-4 pt-4 text-sm">
            <strong>Pre-Walk Technician:</strong>{" "}
            <span className={subdivision.prewalkTechnicianId ? "text-blue-600 font-medium" : "text-muted-foreground"}>
              {getContactName(subdivision.prewalkTechnicianId)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}