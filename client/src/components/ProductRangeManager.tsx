import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Edit, Trash2, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { ProductType, Contact, SubdivisionProductRange } from "@shared/schema";

interface ProductRangeManagerProps {
  subdivisionId: string;
  subdivisionName: string;
  contacts: Contact[];
}

const productRangeSchema = z.object({
  productTypeId: z.string().min(1, "Product type is required"),
  startLot: z.number().min(1, "Start lot must be at least 1"),
  endLot: z.number().min(1, "End lot must be at least 1"),
  constructionManagerId: z.string().optional(),
  concreteContactId: z.string().optional(),
  framingContactId: z.string().optional(),
  drywallContactId: z.string().optional(),
  plumbingContactId: z.string().optional(),
  hvacContactId: z.string().optional(),
  trimCarpenterContactId: z.string().optional(),
}).refine((data) => data.endLot >= data.startLot, {
  message: "End lot must be greater than or equal to start lot",
  path: ["endLot"],
});

type ProductRangeFormData = z.infer<typeof productRangeSchema>;

export default function ProductRangeManager({
  subdivisionId,
  subdivisionName,
  contacts,
}: ProductRangeManagerProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRange, setEditingRange] = useState<SubdivisionProductRange | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ProductRangeFormData>({
    resolver: zodResolver(productRangeSchema),
    defaultValues: {
      productTypeId: "",
      startLot: 1,
      endLot: 1,
      constructionManagerId: undefined,
      concreteContactId: undefined,
      framingContactId: undefined,
      drywallContactId: undefined,
      plumbingContactId: undefined,
      hvacContactId: undefined,
      trimCarpenterContactId: undefined,
    },
  });

  // Fetch product types
  const { data: productTypes = [] } = useQuery<ProductType[]>({
    queryKey: ["/api/product-types"],
  });

  // Fetch subdivision product ranges - use the correct endpoint
  const { data: ranges = [], isLoading } = useQuery({
    queryKey: ["/api/subdivisions", subdivisionId, "product-ranges"],
    queryFn: async () => {
      const response = await fetch(`/api/subdivisions/${subdivisionId}/product-ranges`);
      if (!response.ok) {
        throw new Error('Failed to fetch product ranges');
      }
      return response.json() as Promise<SubdivisionProductRange[]>;
    },
  });

  // Create range mutation
  const createRangeMutation = useMutation({
    mutationFn: (data: ProductRangeFormData) =>
      apiRequest("POST", `/api/subdivisions/${subdivisionId}/product-ranges`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivisionId, "product-ranges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
      setIsDialogOpen(false);
      setEditingRange(null);
      form.reset();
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
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivisionId, "product-ranges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
      setIsDialogOpen(false);
      setEditingRange(null);
      form.reset();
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
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions", subdivisionId, "product-ranges"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
      toast({ title: "Product range deleted successfully" });
    },
    onError: () => {
      toast({ title: "Failed to delete product range", variant: "destructive" });
    },
  });

  const onSubmit = (data: ProductRangeFormData) => {
    if (editingRange) {
      updateRangeMutation.mutate({ ...data, id: editingRange.id });
    } else {
      createRangeMutation.mutate(data);
    }
  };

  const openEditDialog = (range: SubdivisionProductRange) => {
    setEditingRange(range);
    form.reset({
      productTypeId: range.productTypeId || "",
      startLot: range.startLot,
      endLot: range.endLot,
      constructionManagerId: range.constructionManagerId || undefined,
      concreteContactId: range.concreteContactId || undefined,
      framingContactId: range.framingContactId || undefined,
      drywallContactId: range.drywallContactId || undefined,
      plumbingContactId: range.plumbingContactId || undefined,
      hvacContactId: range.hvacContactId || undefined,
      trimCarpenterContactId: range.trimCarpenterContactId || undefined,
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingRange(null);
    form.reset({
      productTypeId: "",
      startLot: 1,
      endLot: 1,
      constructionManagerId: undefined,
      concreteContactId: undefined,
      framingContactId: undefined,
      drywallContactId: undefined,
      plumbingContactId: undefined,
      hvacContactId: undefined,
      trimCarpenterContactId: undefined,
    });
    setIsDialogOpen(true);
  };

  const getProductTypeName = (productTypeId: string) => {
    const productType = productTypes.find((pt) => pt.id === productTypeId);
    return productType?.name || "Unknown";
  };

  const getContactName = (contactId: string | null) => {
    if (!contactId) return "None";
    const contact = contacts.find((c) => c.id === contactId);
    return contact?.name || "Unknown";
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Home className="h-5 w-5" />
            Product Types & Lot Ranges
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">Loading product ranges...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Home className="h-5 w-5" />
          Product Types & Lot Ranges for {subdivisionName}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-muted-foreground">
              Define lot number ranges for different home product types (Horizon, Traditional, Andare, etc.)
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreateDialog} size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Product Range
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingRange ? "Edit Product Range" : "Add Product Range"}
                  </DialogTitle>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="productTypeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Product Type</FormLabel>
                          <FormControl>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select product type" />
                              </SelectTrigger>
                              <SelectContent>
                                {productTypes.map((productType) => (
                                  <SelectItem key={productType.id} value={productType.id}>
                                    {productType.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="startLot"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Lot</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                value={field.value}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="endLot"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>End Lot</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="1"
                                value={field.value}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="constructionManagerId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Construction Manager</FormLabel>
                          <FormControl>
                            <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select construction manager" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                {contacts.map((contact) => (
                                  <SelectItem key={contact.id} value={contact.id}>
                                    {contact.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Trade Assignments */}
                    <div className="space-y-4">
                      <h4 className="text-sm font-medium text-muted-foreground">Trade Assignments</h4>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="concreteContactId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>🏗️ Concrete</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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
                              <FormLabel>🔨 Framing</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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
                              <FormLabel>🧱 Drywall</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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
                              <FormLabel>🚰 Plumbing</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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
                              <FormLabel>❄️ HVAC</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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
                          name="trimCarpenterContactId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>🪚 Trim Carpenter</FormLabel>
                              <FormControl>
                                <Select onValueChange={(value) => field.onChange(value === "none" ? undefined : value)} value={field.value || "none"}>
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select contact" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="none">None</SelectItem>
                                    {contacts.map((contact) => (
                                      <SelectItem key={contact.id} value={contact.id}>
                                        {contact.name}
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

                    <div className="flex justify-end gap-2 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsDialogOpen(false)}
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
          </div>

          {(ranges as SubdivisionProductRange[]).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No product ranges defined. Add ranges to specify which lots contain different home types.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Type</TableHead>
                  <TableHead>Lot Range</TableHead>
                  <TableHead>CM & Trades</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(ranges as SubdivisionProductRange[]).map((range: SubdivisionProductRange) => (
                  <TableRow key={range.id}>
                    <TableCell className="font-medium">
                      {getProductTypeName(range.productTypeId || "")}
                    </TableCell>
                    <TableCell>
                      {range.startLot} - {range.endLot}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs space-y-1">
                        {/* Construction Manager */}
                        {range.constructionManagerId && (
                          <span className="inline-flex items-center gap-0.5 bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-xs font-medium">
                            CM: {getContactName(range.constructionManagerId)?.split(' ')[0] || 'Unknown'}
                          </span>
                        )}
                        
                        {/* Trade assignments in compact format */}
                        <div className="flex flex-wrap gap-1">
                          {[
                            { id: range.concreteContactId, emoji: "🏗️", label: "CON" },
                            { id: range.framingContactId, emoji: "🔨", label: "FRM" },
                            { id: range.drywallContactId, emoji: "🧱", label: "DRY" },
                            { id: range.plumbingContactId, emoji: "🚰", label: "PLM" },
                            { id: range.hvacContactId, emoji: "❄️", label: "HVC" },
                            { id: range.trimCarpenterContactId, emoji: "🪚", label: "TRM" }
                          ].map(({ id, emoji, label }) => {
                            const name = getContactName(id);
                            return name !== "None" ? (
                              <span key={label} className="inline-flex items-center gap-0.5 bg-green-100 text-green-800 px-1.5 py-0.5 rounded text-xs">
                                {emoji} {label}
                              </span>
                            ) : null;
                          }).filter(Boolean)}
                        </div>
                        
                        {/* Show message if no assignments */}
                        {!range.constructionManagerId && ![range.concreteContactId, range.framingContactId, range.drywallContactId, range.plumbingContactId, range.hvacContactId, range.trimCarpenterContactId].some(Boolean) && (
                          <span className="text-muted-foreground text-xs">No assignments</span>
                        )}
                      </div>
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
        </div>
      </CardContent>
    </Card>
  );
}