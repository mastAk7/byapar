import { useEffect, useMemo, useState } from 'react';
import { Branch } from '../components/ui/BranchesBottomSheet';
import { Customer } from '../middleware/types';
import { BranchRepository } from '../middleware/repositories/BranchRepository';
import { CustomerRepository } from '../middleware/repositories/CustomerRepository';
import { DocumentRepository } from '../middleware/repositories/DocumentRepository';
import { databaseService } from '../services/databaseService';

export interface UseCustomersAndBranchesReturn {
  allCustomers: Customer[];
  branches: Branch[];
  selectedBranch: Branch | null;
  selectedCustomer: Customer | null;
  customerSearch: string;
  filteredCustomers: Customer[];
  setCustomerSearch: (search: string) => void;
  selectBranch: (branch: Branch) => void;
  selectCustomer: (customer: Customer) => void;
  addBranch: (newBranch: Branch) => void;
  addCustomer: (newCustomer: Customer) => void;
  updateCustomer: (updatedCustomer: Customer) => void;
  resetSelection: () => void;
  isLoading: boolean;
}

/**
 * Custom hook for managing customers and branches state
 * Handles loading from database, filtering, and selection
 */
export function useCustomersAndBranches(): UseCustomersAndBranchesReturn {
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Load customers and branches from database
  useEffect(() => {
    const loadData = async () => {
      if (!databaseService.isInitialized()) {
        setIsLoading(false);
        return;
      }

      try {
        const customers = await CustomerRepository.getAll();
        if (customers.length > 0) {
          setAllCustomers(customers);
        }

        const branchData = await BranchRepository.getActive();
        if (branchData.length > 0) {
          const branchesWithLogos = await Promise.all(
            branchData.map(async (b) => ({
              id: b.id,
              name: b.name,
              address: b.address,
              gstin: b.gstin,
              logoUri: (await DocumentRepository.retrieveBranchLogo(b.id)) ?? undefined,
            }))
          );
          setBranches(branchesWithLogos);
          setSelectedBranch(branchesWithLogos[0]);
        }
      } catch (error) {
        console.error('[useCustomersAndBranches] Failed to load data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  // Filter customers based on search
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) {
      return allCustomers.slice(0, 10);
    }

    return allCustomers.filter((customer) =>
      customer.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      customer.phone.includes(customerSearch)
    );
  }, [customerSearch, allCustomers]);

  const selectBranch = (branch: Branch) => {
    setSelectedBranch(branch);
  };

  const selectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerSearch('');
  };

  const addBranch = (newBranch: Branch) => {
    setBranches([...branches, newBranch]);
    setSelectedBranch(newBranch);
  };

  const addCustomer = (newCustomer: Customer) => {
    setAllCustomers([...allCustomers, newCustomer]);
    setSelectedCustomer(newCustomer);
  };

  const updateCustomer = (updatedCustomer: Customer) => {
    setAllCustomers((prev) =>
      prev.map((c) => (c.id === updatedCustomer.id ? updatedCustomer : c))
    );
    // Keep selected customer in sync if it was the one edited
    setSelectedCustomer((prev) =>
      prev?.id === updatedCustomer.id ? updatedCustomer : prev
    );
  };

  const resetSelection = () => {
    setSelectedCustomer(null);
    setCustomerSearch('');
  };

  return {
    allCustomers,
    branches,
    selectedBranch,
    selectedCustomer,
    customerSearch,
    filteredCustomers,
    setCustomerSearch,
    selectBranch,
    selectCustomer,
    addBranch,
    addCustomer,
    updateCustomer,
    resetSelection,
    isLoading,
  };
}
