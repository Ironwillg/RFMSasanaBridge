import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Subdivision, Company, Contact } from "@shared/schema";
import { Pencil, Save, X } from "lucide-react";

interface EditableCell {
  subdivisionId: string;
  field: string;
  productTypeId?: string;
  rangeId?: string;
}

export default function SpreadsheetView() {
  const [editingCell, setEditingCell] = useState<EditableCell | null>(null);
  const [editValue, setEditValue] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all data
  const { data: subdivisions = [], isLoading: subdivisionsLoading } = useQuery<Subdivision[]>({
    queryKey: ["/api/subdivisions"],
  });

  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  const { data: contacts = [] } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  const { data: productTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/product-types"],
  });

  const { data: allProductRanges = [] } = useQuery<any[]>({
    queryKey: ["/api/subdivision-product-ranges"],
  });

  // Update subdivision mutation
  const updateSubdivisionMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<Subdivision>) =>
      apiRequest("PUT", `/api/subdivisions/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivisions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
      setEditingCell(null);
      toast({ title: "Updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

  // Update product range mutation
  const updateRangeMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: string } & any) =>
      apiRequest("PUT", `/api/subdivision-product-ranges/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subdivision-product-ranges"] });
      setEditingCell(null);
      toast({ title: "Updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

  // Create expanded data structure like your spreadsheet
  const spreadsheetData = React.useMemo(() => {
    const rows: any[] = [];
    
    subdivisions.forEach((subdivision: Subdivision) => {
      const subdivisionRanges = allProductRanges.filter((range: any) => range.subdivisionId === subdivision.id);
      
      if (subdivisionRanges.length === 0) {
        // Subdivision with no product lines
        rows.push({
          ...subdivision,
          productType: null,
          lotRange: null,
          rangeId: null,
          constructionManagerId: null,
          concreteContactId: null,
          framingContactId: null,
          drywallContactId: null,
          plumbingContactId: null,
          hvacContactId: null,
          trimCarpenterContactId: null,
        });
      } else {
        // One row per product range (like your spreadsheet)
        subdivisionRanges.forEach((range: any) => {
          const productType = productTypes.find((pt: any) => pt.id === range.productTypeId);
          rows.push({
            ...subdivision,
            productType: productType?.name || 'Unknown',
            productTypeId: range.productTypeId,
            lotRange: `${range.startLot}-${range.endLot}`,
            rangeId: range.id,
            constructionManagerId: range.constructionManagerId || subdivision.currentCm1Id,
            concreteContactId: range.concreteContactId,
            framingContactId: range.framingContactId,
            drywallContactId: range.drywallContactId,
            plumbingContactId: range.plumbingContactId,
            hvacContactId: range.hvacContactId,
            trimCarpenterContactId: range.trimCarpenterContactId,
          });
        });
      }
    });
    
    return rows;
  }, [subdivisions, allProductRanges, productTypes]);

  const getCompanyName = (companyId: string | null) => {
    if (!companyId) return "";
    const company = companies.find((c: Company) => c.id === companyId);
    return company?.name || "";
  };

  const getContactName = (contactId: string | null) => {
    if (!contactId) return "";
    const contact = contacts.find((c: Contact) => c.id === contactId);
    return contact?.name || "";
  };

  const startEdit = (subdivisionId: string, field: string, currentValue: string, rangeId?: string, productTypeId?: string) => {
    setEditingCell({ subdivisionId, field, rangeId, productTypeId });
    setEditValue(currentValue || (field.includes('Id') ? 'none' : ''));
  };

  const saveEdit = () => {
    if (!editingCell) return;

    const { subdivisionId, field, rangeId } = editingCell;

    if (rangeId && ['constructionManagerId', 'concreteContactId', 'framingContactId', 'drywallContactId', 'plumbingContactId', 'hvacContactId', 'trimCarpenterContactId', 'startLot', 'endLot', 'productTypeId'].includes(field)) {
      // Update product range
      let updateValue = editValue === 'none' ? null : editValue;
      if (field === 'startLot' || field === 'endLot') {
        updateValue = parseInt(editValue) || 1;
      }
      updateRangeMutation.mutate({
        id: rangeId,
        [field]: updateValue,
      });
    } else {
      // Update subdivision
      updateSubdivisionMutation.mutate({
        id: subdivisionId,
        [field]: editValue === 'none' ? null : editValue,
      });
    }
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue("");
  };

  const renderEditableCell = (
    value: string, 
    subdivisionId: string, 
    field: string, 
    rangeId?: string, 
    productTypeId?: string,
    type: 'text' | 'select' = 'text',
    options?: { value: string; label: string }[]
  ) => {
    const isEditing = editingCell?.subdivisionId === subdivisionId && 
                     editingCell?.field === field && 
                     editingCell?.rangeId === rangeId;

    if (isEditing) {
      return (
        <div className="flex items-center gap-1">
          {type === 'select' ? (
            <Select value={editValue} onValueChange={setEditValue}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {options?.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="h-8 text-xs"
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveEdit();
                if (e.key === 'Escape') cancelEdit();
              }}
            />
          )}
          <Button size="sm" variant="ghost" onClick={saveEdit} className="h-6 w-6 p-0">
            <Save className="h-3 w-3" />
          </Button>
          <Button size="sm" variant="ghost" onClick={cancelEdit} className="h-6 w-6 p-0">
            <X className="h-3 w-3" />
          </Button>
        </div>
      );
    }

    if (type === 'select' && value) {
      // For select fields, show a badge when there's a value
      const displayValue = field === 'productTypeId' && value ? 
        (productTypes.find((pt: any) => pt.id === value)?.name || value) : value;
      
      return (
        <div 
          className="flex items-center justify-between group cursor-pointer hover:bg-muted/50 p-1 rounded"
          onClick={() => startEdit(subdivisionId, field, value, rangeId, productTypeId)}
        >
          <span className={`text-xs px-2 py-1 rounded ${
            field === 'productTypeId' ? 'bg-purple-100 text-purple-800' : 'text-foreground'
          }`}>
            {displayValue || '-'}
          </span>
          <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50" />
        </div>
      );
    }

    return (
      <div 
        className="flex items-center justify-between group cursor-pointer hover:bg-muted/50 p-1 rounded"
        onClick={() => startEdit(subdivisionId, field, value, rangeId, productTypeId)}
      >
        <span className="text-xs">{value || '-'}</span>
        <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50" />
      </div>
    );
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
      <Card>
        <CardHeader>
          <CardTitle>Subdivision Management - Spreadsheet View</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-xs">
                  <TableHead className="w-24">Company</TableHead>
                  <TableHead className="w-32">Subdivision</TableHead>
                  <TableHead className="w-16">Sub Abbr</TableHead>
                  <TableHead className="w-20">Type</TableHead>
                  <TableHead className="w-20">Lot Range</TableHead>
                  <TableHead className="w-24">Town</TableHead>
                  <TableHead className="w-20">CM1</TableHead>
                  <TableHead className="w-20">CM2</TableHead>
                  <TableHead className="w-20">CM3</TableHead>
                  <TableHead className="w-20">Framing Trade</TableHead>
                  <TableHead className="w-20">Concrete Trade</TableHead>
                  <TableHead className="w-20">Drywall</TableHead>
                  <TableHead className="w-20">Carpet Transitions</TableHead>
                  <TableHead className="w-32">Cabinets Installed before Hard Order</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {spreadsheetData.map((row, index) => (
                  <TableRow key={`${row.id}-${row.rangeId || 'base'}-${index}`} className="text-xs">
                    <TableCell>{getCompanyName(row.companyId)}</TableCell>
                    <TableCell>
                      {renderEditableCell(row.name, row.id, 'name')}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(row.code, row.id, 'code')}
                    </TableCell>
                    <TableCell>
                      {row.rangeId ? renderEditableCell(
                        row.productTypeId || '',
                        row.id,
                        'productTypeId',
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        productTypes.map((pt: any) => ({ value: pt.id, label: pt.name }))
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {row.rangeId ? (
                        <div className="flex items-center gap-1">
                          {renderEditableCell(
                            row.lotRange?.split('-')[0] || '1',
                            row.id,
                            'startLot',
                            row.rangeId,
                            row.productTypeId,
                            'text'
                          )}
                          <span className="text-xs text-muted-foreground">-</span>
                          {renderEditableCell(
                            row.lotRange?.split('-')[1] || '1',
                            row.id,
                            'endLot',
                            row.rangeId,
                            row.productTypeId,
                            'text'
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(row.town || '', row.id, 'town')}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.constructionManagerId) || '', 
                        row.id, 
                        'constructionManagerId', 
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.currentCm2Id) || '', 
                        row.id, 
                        'currentCm2Id',
                        undefined,
                        undefined,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.currentCm3Id) || '', 
                        row.id, 
                        'currentCm3Id',
                        undefined,
                        undefined,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.framingContactId) || '', 
                        row.id, 
                        'framingContactId', 
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.concreteContactId) || '', 
                        row.id, 
                        'concreteContactId', 
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.drywallContactId) || '', 
                        row.id, 
                        'drywallContactId', 
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      {renderEditableCell(
                        getContactName(row.trimCarpenterContactId) || '', 
                        row.id, 
                        'trimCarpenterContactId', 
                        row.rangeId,
                        row.productTypeId,
                        'select',
                        contacts.map(c => ({ value: c.id, label: c.name }))
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">-</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}