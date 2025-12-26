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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertContactSchema, insertCompanySchema, type Contact, type Company } from "@shared/schema";
import { z } from "zod";
import { Pencil, Trash2, Plus, Users, Phone, Mail, Building2, UserCheck, Search, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const contactFormSchema = insertContactSchema.extend({
  id: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

const companyFormSchema = insertCompanySchema.extend({
  id: z.string().optional(),
});

type CompanyFormData = z.infer<typeof companyFormSchema>;

export default function ContactsPage() {
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCompanyDialogOpen, setIsCompanyDialogOpen] = useState(false);
  
  // Filter state
  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'internal' | 'external'>('all');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "",
      title: "",
      phone: "",
      email: "",
      companyId: "",
      isInternal: false,
      isActive: true,
    },
  });

  const companyForm = useForm<CompanyFormData>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      name: "",
      code: "",
    },
  });

  // Fetch contacts
  const { data: contacts = [], isLoading: contactsLoading } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
  });

  // Fetch companies
  const { data: companies = [] } = useQuery<Company[]>({
    queryKey: ["/api/companies"],
  });

  // Create contact mutation
  const createContactMutation = useMutation({
    mutationFn: (data: ContactFormData) => apiRequest("/api/contacts", "POST", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      setIsDialogOpen(false);
      form.reset();
      toast({ title: "Contact created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create contact", variant: "destructive" });
    },
  });

  // Update contact mutation
  const updateContactMutation = useMutation({
    mutationFn: ({ id, ...data }: ContactFormData & { id: string }) =>
      apiRequest(`/api/contacts/${id}`, "PUT", data),
    onSuccess: async (response) => {
      const data = await response.json();
      console.log("Contact update successful:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      setIsDialogOpen(false);
      setEditingContact(null);
      form.reset();
      toast({ title: "Contact updated successfully", description: `Updated contact: ${data.name}` });
    },
    onError: (error) => {
      console.error("Contact update failed:", error);
      toast({ title: "Failed to update contact", variant: "destructive", description: String(error) });
    },
  });

  // Delete contact mutation
  const deleteContactMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/contacts/${id}`, "DELETE"),
    onSuccess: () => {
      console.log("Contact deletion successful");
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      toast({ title: "Contact deleted successfully", description: "Contact has been removed from the system" });
    },
    onError: (error) => {
      console.error("Contact deletion failed:", error);
      toast({ title: "Failed to delete contact", variant: "destructive", description: String(error) });
    },
  });

  // Create company mutation
  const createCompanyMutation = useMutation({
    mutationFn: (data: CompanyFormData) => apiRequest("/api/companies", "POST", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setIsCompanyDialogOpen(false);
      companyForm.reset();
      toast({ title: "Company created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create company", variant: "destructive" });
    },
  });

  // Update company mutation
  const updateCompanyMutation = useMutation({
    mutationFn: ({ id, ...data }: CompanyFormData & { id: string }) =>
      apiRequest(`/api/companies/${id}`, "PUT", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setIsCompanyDialogOpen(false);
      setEditingCompany(null);
      companyForm.reset();
      toast({ title: "Company updated successfully" });
    },
    onError: (error) => {
      toast({ title: "Failed to update company", variant: "destructive", description: String(error) });
    },
  });

  // Delete company mutation
  const deleteCompanyMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/companies/${id}`, "DELETE"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({ title: "Company deleted successfully" });
    },
    onError: (error) => {
      toast({ title: "Failed to delete company", variant: "destructive", description: String(error) });
    },
  });

  const onSubmit = (data: ContactFormData) => {
    if (editingContact) {
      updateContactMutation.mutate({ ...data, id: editingContact.id });
    } else {
      createContactMutation.mutate(data);
    }
  };

  const onCompanySubmit = (data: CompanyFormData) => {
    if (editingCompany) {
      updateCompanyMutation.mutate({ ...data, id: editingCompany.id });
    } else {
      createCompanyMutation.mutate(data);
    }
  };

  const openEditDialog = (contact: Contact) => {
    setEditingContact(contact);
    form.reset({
      name: contact.name,
      title: contact.title,
      phone: contact.phone || "",
      email: contact.email || "",
      companyId: contact.companyId || "",
      isInternal: contact.isInternal ?? false,
      isActive: contact.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingContact(null);
    form.reset();
    setIsDialogOpen(true);
  };

  const openEditCompanyDialog = (company: Company) => {
    setEditingCompany(company);
    companyForm.reset({
      name: company.name,
      code: company.code,
    });
    setIsCompanyDialogOpen(true);
  };

  const openCreateCompanyDialog = () => {
    setEditingCompany(null);
    companyForm.reset();
    setIsCompanyDialogOpen(true);
  };

  const getCompanyName = (companyId: string | null) => {
    if (!companyId) return "No Company";
    const company = companies.find((c: Company) => c.id === companyId);
    return company?.name || "Unknown Company";
  };

  // Filter contacts
  const filteredContacts = contacts.filter((contact: Contact) => {
    const matchesText = filterText === '' || 
      contact.name.toLowerCase().includes(filterText.toLowerCase()) ||
      (contact.title || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (contact.email || '').toLowerCase().includes(filterText.toLowerCase()) ||
      (contact.phone || '').toLowerCase().includes(filterText.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || 
      (statusFilter === 'active' && contact.isActive) ||
      (statusFilter === 'inactive' && !contact.isActive);
    
    const matchesCompany = companyFilter === 'all' || contact.companyId === companyFilter;
    
    const matchesType = typeFilter === 'all' ||
      (typeFilter === 'internal' && contact.isInternal) ||
      (typeFilter === 'external' && !contact.isInternal);
    
    return matchesText && matchesStatus && matchesCompany && matchesType;
  });

  const clearFilters = () => {
    setFilterText('');
    setStatusFilter('all');
    setCompanyFilter('all');
    setTypeFilter('all');
  };

  const hasActiveFilters = filterText !== '' || statusFilter !== 'all' || companyFilter !== 'all' || typeFilter !== 'all';

  if (contactsLoading) {
    return (
      <div className="container mx-auto py-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-lg">Loading contacts...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-2 px-2">
      {/* Header */}
      <div className="flex items-center gap-1 mb-2">
        <Users className="h-4 w-4 text-gray-600" />
        <h1 className="text-lg font-bold text-gray-900">Contact Management</h1>
      </div>

      <Tabs defaultValue="contacts" className="w-full">
        <TabsList className="mb-2">
          <TabsTrigger value="contacts" className="text-xs">
            <Users className="h-3 w-3 mr-1" />
            Contacts
          </TabsTrigger>
          <TabsTrigger value="companies" className="text-xs">
            <Building2 className="h-3 w-3 mr-1" />
            Companies
          </TabsTrigger>
        </TabsList>

        {/* Contacts Tab */}
        <TabsContent value="contacts">
          {/* Filter Bar */}
          <div className="flex flex-wrap gap-2 mb-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <Input
                placeholder="Search contacts..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                className="pl-8 h-8 text-sm"
                data-testid="input-contact-search"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value: 'all' | 'active' | 'inactive') => setStatusFilter(value)}>
              <SelectTrigger className="w-[120px] h-8 text-xs" data-testid="select-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={companyFilter} onValueChange={setCompanyFilter}>
              <SelectTrigger className="w-[150px] h-8 text-xs" data-testid="select-company-filter">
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
            <Select value={typeFilter} onValueChange={(value: 'all' | 'internal' | 'external') => setTypeFilter(value)}>
              <SelectTrigger className="w-[120px] h-8 text-xs" data-testid="select-type-filter">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="internal">Internal</SelectItem>
                <SelectItem value="external">External</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2">
                <X className="h-3 w-3 mr-1" />
                <span className="text-xs">Clear</span>
              </Button>
            )}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreateDialog} size="sm" className="h-7 px-2" data-testid="button-add-contact">
                  <Plus className="h-3 w-3 mr-1" />
                  <span className="text-xs">Add Contact</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editingContact ? "Edit Contact" : "Create New Contact"}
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
                            <Input placeholder="Enter contact name" {...field} data-testid="input-contact-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="title"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter title (e.g., CM, Field Tech)" {...field} data-testid="input-contact-title" />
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
                            <Select 
                              onValueChange={(value) => field.onChange(value === "__none__" ? null : value)} 
                              value={field.value || "__none__"}
                            >
                              <SelectTrigger data-testid="select-contact-company">
                                <SelectValue placeholder="Select company" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none__">No Company</SelectItem>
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
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter phone number" {...field} value={field.value || ""} data-testid="input-contact-phone" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="Enter email address" {...field} value={field.value || ""} data-testid="input-contact-email" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="isInternal"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                          <div className="space-y-0.5">
                            <FormLabel>Internal Employee</FormLabel>
                            <p className="text-xs text-muted-foreground">
                              Mark as internal employee or subcontractor
                            </p>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value ?? false}
                              onCheckedChange={field.onChange}
                              data-testid="switch-contact-internal"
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
                        disabled={createContactMutation.isPending || updateContactMutation.isPending}
                        data-testid="button-submit-contact"
                      >
                        {editingContact ? "Update" : "Create"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Contact List */}
          <div className="border rounded-md shadow-sm bg-white">
            <div className="px-3 py-2 border-b bg-gray-50">
              <h2 className="text-sm font-semibold text-gray-900">
                {hasActiveFilters 
                  ? `Showing ${filteredContacts.length} of ${contacts.length} contacts` 
                  : `All Contacts (${contacts.length})`}
              </h2>
            </div>
            
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="h-8">
                    <TableHead className="text-xs p-2 w-32">Name</TableHead>
                    <TableHead className="text-xs p-2 w-20">Title</TableHead>
                    <TableHead className="text-xs p-2 w-24">Company</TableHead>
                    <TableHead className="text-xs p-2 w-16">Type</TableHead>
                    <TableHead className="text-xs p-2 w-40">Contact Info</TableHead>
                    <TableHead className="text-xs p-2 w-16">Status</TableHead>
                    <TableHead className="text-xs p-2 w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContacts.map((contact: Contact) => (
                    <TableRow key={contact.id} className="h-12 hover:bg-gray-50" data-testid={`row-contact-${contact.id}`}>
                      <TableCell className="text-xs p-2 font-medium">
                        {contact.name}
                      </TableCell>
                      <TableCell className="p-2">
                        <Badge variant="secondary" className="text-xs px-1.5 py-0.5">
                          {contact.title}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs p-2">
                        {getCompanyName(contact.companyId)}
                      </TableCell>
                      <TableCell className="p-2">
                        {contact.isInternal ? (
                          <Badge className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-800">
                            <UserCheck className="h-2.5 w-2.5 mr-0.5" />
                            Internal
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs px-1.5 py-0.5">
                            External
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="p-2">
                        <div className="space-y-0.5">
                          {contact.phone && (
                            <div className="flex items-center gap-1 text-xs text-gray-600">
                              <Phone className="h-2.5 w-2.5" />
                              <span className="truncate">{contact.phone}</span>
                            </div>
                          )}
                          {contact.email && (
                            <div className="flex items-center gap-1 text-xs text-gray-600">
                              <Mail className="h-2.5 w-2.5" />
                              <span className="truncate max-w-36">{contact.email}</span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="p-2">
                        <Badge 
                          variant={contact.isActive ? "default" : "secondary"} 
                          className="text-xs px-1.5 py-0.5"
                        >
                          {contact.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="p-2">
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => openEditDialog(contact)}
                            data-testid={`button-edit-contact-${contact.id}`}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => deleteContactMutation.mutate(contact.id)}
                            disabled={deleteContactMutation.isPending}
                            data-testid={`button-delete-contact-${contact.id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>

        {/* Companies Tab */}
        <TabsContent value="companies">
          <div className="flex justify-end mb-2">
            <Dialog open={isCompanyDialogOpen} onOpenChange={setIsCompanyDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openCreateCompanyDialog} size="sm" className="h-7 px-2" data-testid="button-add-company">
                  <Plus className="h-3 w-3 mr-1" />
                  <span className="text-xs">Add Company</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editingCompany ? "Edit Company" : "Create New Company"}
                  </DialogTitle>
                </DialogHeader>
                <Form {...companyForm}>
                  <form onSubmit={companyForm.handleSubmit(onCompanySubmit)} className="space-y-4">
                    <FormField
                      control={companyForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter company name" {...field} data-testid="input-company-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={companyForm.control}
                      name="code"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Code</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter code (e.g., L, D, P)" {...field} data-testid="input-company-code" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end space-x-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsCompanyDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createCompanyMutation.isPending || updateCompanyMutation.isPending}
                        data-testid="button-submit-company"
                      >
                        {editingCompany ? "Update" : "Create"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          {/* Company List */}
          <div className="border rounded-md shadow-sm bg-white">
            <div className="px-3 py-2 border-b bg-gray-50">
              <h2 className="text-sm font-semibold text-gray-900">
                All Companies ({companies.length})
              </h2>
            </div>
            
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="h-8">
                    <TableHead className="text-xs p-2 w-48">Name</TableHead>
                    <TableHead className="text-xs p-2 w-24">Code</TableHead>
                    <TableHead className="text-xs p-2 w-24">Contacts</TableHead>
                    <TableHead className="text-xs p-2 w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {companies.map((company: Company) => (
                    <TableRow key={company.id} className="h-12 hover:bg-gray-50" data-testid={`row-company-${company.id}`}>
                      <TableCell className="text-xs p-2 font-medium">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3 w-3 text-gray-400" />
                          {company.name}
                        </div>
                      </TableCell>
                      <TableCell className="p-2">
                        <Badge variant="secondary" className="text-xs px-1.5 py-0.5">
                          {company.code}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs p-2">
                        {contacts.filter(c => c.companyId === company.id).length} contacts
                      </TableCell>
                      <TableCell className="p-2">
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => openEditCompanyDialog(company)}
                            data-testid={`button-edit-company-${company.id}`}
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => deleteCompanyMutation.mutate(company.id)}
                            disabled={deleteCompanyMutation.isPending}
                            data-testid={`button-delete-company-${company.id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}