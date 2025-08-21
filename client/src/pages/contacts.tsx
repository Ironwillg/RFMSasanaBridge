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
import { insertContactSchema, type Contact, type Company } from "@shared/schema";
import { z } from "zod";
import { Pencil, Trash2, Plus, Users, Phone, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

const contactFormSchema = insertContactSchema.extend({
  id: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

export default function ContactsPage() {
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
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
      isActive: true,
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

  const onSubmit = (data: ContactFormData) => {
    if (editingContact) {
      updateContactMutation.mutate({ ...data, id: editingContact.id });
    } else {
      createContactMutation.mutate(data);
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
      isActive: contact.isActive ?? true,
    });
    setIsDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingContact(null);
    form.reset();
    setIsDialogOpen(true);
  };

  const getCompanyName = (companyId: string | null) => {
    if (!companyId) return "No Company";
    const company = companies.find((c: Company) => c.id === companyId);
    return company?.name || "Unknown Company";
  };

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
      {/* Compact Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1">
          <Users className="h-4 w-4 text-gray-600" />
          <h1 className="text-lg font-bold text-gray-900">Contact Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={openCreateDialog} size="sm" className="h-7 px-2">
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
                        <Input placeholder="Enter contact name" {...field} />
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
                        <Select onValueChange={field.onChange} value={field.value}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select title" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CM">Construction Manager</SelectItem>
                            <SelectItem value="Area CM">Area Construction Manager</SelectItem>
                            <SelectItem value="Field">Field Tech</SelectItem>
                            <SelectItem value="CSR">Customer Service Rep</SelectItem>
                            <SelectItem value="Manager">Manager</SelectItem>
                            <SelectItem value="Supervisor">Supervisor</SelectItem>
                          </SelectContent>
                        </Select>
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
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter phone number" {...field} value={field.value || ""} />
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
                        <Input type="email" placeholder="Enter email address" {...field} value={field.value || ""} />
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
                      createContactMutation.isPending || updateContactMutation.isPending
                    }
                  >
                    {editingContact ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Compact Contact List */}
      <div className="border rounded-md shadow-sm bg-white">
        {/* Compact Header */}
        <div className="px-3 py-2 border-b bg-gray-50">
          <h2 className="text-sm font-semibold text-gray-900">
            All Contacts ({contacts.length})
          </h2>
        </div>
        
        {/* Compact Table */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="h-8">
                <TableHead className="text-xs p-2 w-32">Name</TableHead>
                <TableHead className="text-xs p-2 w-20">Title</TableHead>
                <TableHead className="text-xs p-2 w-24">Company</TableHead>
                <TableHead className="text-xs p-2 w-40">Contact Info</TableHead>
                <TableHead className="text-xs p-2 w-16">Status</TableHead>
                <TableHead className="text-xs p-2 w-20">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contacts.map((contact: Contact) => (
                <TableRow key={contact.id} className="h-12 hover:bg-gray-50">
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
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => deleteContactMutation.mutate(contact.id)}
                        disabled={deleteContactMutation.isPending}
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
    </div>
  );
}